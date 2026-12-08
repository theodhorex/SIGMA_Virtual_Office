import { redirect } from "next/navigation";
import { prisma } from "@virtual-office/db";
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

  let roomCount = 0;
  let activeEventTitle: string | null = null;
  try {
    const [count, activeEvent] = await Promise.all([
      prisma.room.count(),
      prisma.spaceEvent.findFirst({
        where: { isActive: true },
        orderBy: { startsAt: "asc" },
        select: { title: true },
      }),
    ]);
    roomCount = count;
    activeEventTitle = activeEvent?.title ?? null;
  } catch {
    roomCount = 0;
    activeEventTitle = null;
  }

  return (
    <LoginForm
      showDemoAccounts={process.env.NODE_ENV !== "production"}
      roomCount={roomCount}
      activeEventTitle={activeEventTitle}
      idleLoggedOut={idleLoggedOut}
      redirectPath={redirectPath}
    />
  );
}
