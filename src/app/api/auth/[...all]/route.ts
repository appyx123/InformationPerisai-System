import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import db, { mAnggota, mAkun, queryRead } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionRecord,
  destroySessionRecord,
  verifyPassword,
  hashPassword,
  isLegacyPasswordHash,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const action = url.pathname.split("/").pop();

  if (action === "logout") {
    try {
      const cookieHeader = request.headers.get("cookie") || "";
      const match = cookieHeader.match(
        new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`)
      );
      const token = match ? decodeURIComponent(match[1].trim()) : null;

      if (token) {
        await destroySessionRecord(token);
      }
    } catch (err) {
      console.warn("[auth] Gagal memproses logout pada DB:", err);
    }

    const response = NextResponse.redirect(new URL("/admin/login", request.url), 303);
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  return NextResponse.json(
    { error: "Endpoint tidak ditemukan" },
    { status: 404 }
  );
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const action = url.pathname.split("/").pop();

  if (action === "logout") {
    try {
      const cookieHeader = request.headers.get("cookie") || "";
      const match = cookieHeader.match(
        new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`)
      );
      const token = match ? decodeURIComponent(match[1].trim()) : null;

      if (token) {
        await destroySessionRecord(token);
      }
    } catch (err) {
      console.warn("[auth] Gagal memproses logout pada DB:", err);
    }

    const response = NextResponse.redirect(new URL("/admin/login", request.url), 303);
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  if (action === "login") {
    try {
      // 1. Rate Limiting untuk mencegah brute-force attacks
      const clientIp =
        request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        "127.0.0.1";

      const rl = checkRateLimit(`auth-login-${clientIp}`, {
        limit: 10,
        windowMs: 60 * 1000,
      });

      if (!rl.isAllowed) {
        return NextResponse.json(
          {
            error:
              "Terlalu banyak percobaan login. Silakan tunggu 1 menit sebelum mencoba kembali.",
          },
          { status: 429 }
        );
      }

      const body = await request.json();
      const identifier = String(
        body.email || body.identifier || body.username || ""
      ).trim();
      const password = String(body.password || "");
      const cleanPrn = identifier.replace(/\s+/g, "").toUpperCase();

      if (!identifier || !password) {
        return NextResponse.json(
          { error: "Email/PRN dan kata sandi wajib diisi." },
          { status: 400 }
        );
      }

      // 2. Validasi Cloudflare Turnstile anti-bot token
      const turnstileToken = String(
        body.turnstileToken || body["cf-turnstile-response"] || ""
      );
      const isHuman = await verifyTurnstileToken(turnstileToken, clientIp);
      if (!isHuman) {
        return NextResponse.json(
          { error: "Verifikasi keamanan Turnstile gagal atau kedaluwarsa. Silakan coba kembali." },
          { status: 403 }
        );
      }

      const anggota = await db.query.mAnggota.findFirst({
        where: or(
          eq(mAnggota.email, identifier.toLowerCase()),
          eq(mAnggota.idPerisai, cleanPrn)
        ),
        with: {
          akun: {
            with: { role: true },
          },
        },
      });

      // 3. Validasi keberadaan akun dan status aktif (isActive === 1)
      if (!anggota || !anggota.akun || anggota.akun.isActive !== 1) {
        return NextResponse.json(
          { error: "Kredensial login tidak valid atau akun telah dinonaktifkan." },
          { status: 401 }
        );
      }

      const isValid = await verifyPassword(password, anggota.akun.passwordHash);
      if (!isValid) {
        return NextResponse.json(
          { error: "Kredensial login tidak valid atau akun telah dinonaktifkan." },
          { status: 401 }
        );
      }

      // 4 & 5. Gabungkan migrasi hash SHA-256 (jika legacy) + pembaruan lastLogin dalam 1 query update
      const now = Math.floor(Date.now() / 1000);
      const akunUpdateData: { lastLogin: number; passwordHash?: string } = {
        lastLogin: now,
      };

      if (isLegacyPasswordHash(anggota.akun.passwordHash)) {
        try {
          akunUpdateData.passwordHash = await hashPassword(password);
        } catch (migrationErr) {
          console.error(
            `[auth] Gagal membuat hash kata sandi baru untuk akun ID ${anggota.akun.idAkun}:`,
            migrationErr
          );
        }
      }

      try {
        await db
          .update(mAkun)
          .set(akunUpdateData)
          .where(eq(mAkun.idAkun, anggota.akun.idAkun));
      } catch (updateErr) {
        console.warn("[auth] Gagal memperbarui metadata akun saat login:", updateErr);
      }

      // 6. Generate token ber-entropi tinggi dan simpan sesi ke T_Sesi
      const userAgent = request.headers.get("user-agent") || null;
      const { token } = await createSessionRecord({
        idAkun: anggota.akun.idAkun,
        ipAddress: clientIp,
        userAgent,
      });

      // Ambil role CMS efektif dari T_Akun_Role (fallback ke M_Akun.id_role)
      let effectiveRoleName = anggota.akun.role?.namaRole || "EDITOR";
      try {
        const cmsRoleRows = await queryRead<{ nama_role: string }>(
          `SELECT r.nama_role
           FROM T_Akun_Role ar
           JOIN M_Role r ON r.id_role = ar.id_role
           WHERE ar.id_akun = ? AND r.modul = 'cms'
           ORDER BY r.id_role ASC
           LIMIT 1`,
          [anggota.akun.idAkun]
        );
        if (cmsRoleRows[0]?.nama_role) {
          effectiveRoleName = cmsRoleRows[0].nama_role;
        }
      } catch {
        // Fallback ke M_Akun.id_role bila DB lokal belum memiliki T_Akun_Role
      }

      const response = NextResponse.json({
        success: true,
        user: {
          id: anggota.idPerisai,
          name: anggota.namaLengkap,
          email: anggota.email,
          role: effectiveRoleName,
        },
      });

      response.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_MAX_AGE_SECONDS,
      });

      return response;
    } catch (err) {
      console.error("[auth] Terjadi kesalahan saat autentikasi:", err);
      return NextResponse.json(
        { error: "Terjadi kesalahan saat otentikasi." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { error: "Endpoint tidak ditemukan" },
    { status: 404 }
  );
}

