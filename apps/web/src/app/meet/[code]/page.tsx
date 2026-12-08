import { getCurrentUser } from "@/lib/auth";
import { MeetClient } from "./meet-client";

export default async function MeetPage(props: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await props.params;
  const user = await getCurrentUser();

  return (
    <MeetClient
      code={code}
      currentUser={
        user
          ? { id: user.id, displayName: user.displayName, role: user.role }
          : null
      }
    />
  );
}
