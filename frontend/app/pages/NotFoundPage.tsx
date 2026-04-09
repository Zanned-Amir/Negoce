import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#f4f8fb] grid place-items-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-[#d4e4ea] bg-white p-8 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#0f7a8a]/10 text-[#0f7a8a] grid place-items-center">
          <Compass size={22} />
        </div>
        <h1 className="text-2xl font-black text-slate-900">Page Not Found</h1>
        <p className="text-sm text-slate-500">
          The page you are looking for does not exist or was moved.
        </p>
        <div className="pt-2">
          <Button
            asChild
            className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
          >
            <Link to="/">Go to Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
