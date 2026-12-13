import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/app/actions/auth";

const resetRateMap = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: Request) {
  try {
    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const now = Date.now();
    let rec = resetRateMap.get(ip);
    if (!rec || rec.resetAt <= now) {
      if (resetRateMap.size > 5000) resetRateMap.clear();
      rec = { count: 0, resetAt: now + 15 * 60 * 1000 };
      resetRateMap.set(ip, rec);
    }
    rec.count += 1;
    if (rec.count > 8) {
      return NextResponse.json(
        { success: false, error: "Trop de demandes de réinitialisation. Réessayez dans 15 minutes." },
        { status: 429 }
      );
    }

    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ success: false, error: "Adresse email requise." }, { status: 400 });
    }
    const result = await requestPasswordReset(email);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Erreur serveur lors de la réinitialisation." },
      { status: 500 }
    );
  }
}
