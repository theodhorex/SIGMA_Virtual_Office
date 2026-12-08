import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { officeLocationPath } from "@/lib/office-link";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; room?: string | string[]; location?: string | string[] }>;
}) {
  const params = await searchParams;
  const redirectPath = typeof params.room === "string" && params.room
    ? officeLocationPath(params.room, typeof params.location === "string" ? params.location : undefined)
    : "/";
  const user = await getCurrentUser();
  if (user) {
    redirect(redirectPath);
  }

  const idleLoggedOut = params.reason === "idle";

  return (
    <LoginForm
      showDemoAccounts={process.env.NODE_ENV !== "production"}
      idleLoggedOut={idleLoggedOut}
      redirectPath={redirectPath}
    />
  );
}
