import { completeSubscription } from "@/actions/user";
import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<{ session_id?: string; cancel?: string }>;
};

const PaymentPage = async ({ searchParams }: Props) => {
  const { session_id } = await searchParams;

  if (session_id) {
    const result = await completeSubscription(session_id);
    if (result.status === 200) redirect("/auth/callback");
  }

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-y-3 text-white">
      <h1 className="text-2xl font-bold">
        {session_id ? "We could not confirm your payment" : "Payment cancelled"}
      </h1>
      <a href="/auth/callback" className="text-[#BDBDBD] underline">
        Back to dashboard
      </a>
    </div>
  );
};

export default PaymentPage;
