import { NextResponse } from "next/server";
import { configStatus } from "@/lib/env";
export async function GET() { return NextResponse.json(configStatus()); }
