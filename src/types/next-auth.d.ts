import type { DefaultSession } from "next-auth";
import type { UserRole } from "@/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: UserRole;
      name: string;
    } & DefaultSession["user"];
  }

  interface User {
    username?: string;
    role?: UserRole;
  }
}
