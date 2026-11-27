import { route } from "@/lib/api";
import { suggest } from "@/server/catalog";

export const GET = route(async (req) => suggest((req.nextUrl.searchParams.get("q") ?? "").slice(0, 60)));
