import { NextResponse } from "next/server";
import { auth } from "./auth";
import type { SessionUser, UserRole } from "@/types";

export const OWNER_ONLY_PAGE_PREFIXES = [
  "/stock",
  "/suppliers",
  "/reports",
  "/audit",
  "/settings",
];

export function isOwnerOnlyPath(pathname: string): boolean {
  return OWNER_ONLY_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    name: session.user.name ?? "",
    username: session.user.username ?? "",
    role: (session.user.role ?? "cashier") as UserRole,
  };
}

export async function requireApiAuth(allowedRoles?: UserRole[]): Promise<
  | { user: SessionUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Pemilik (Admin)." },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}
