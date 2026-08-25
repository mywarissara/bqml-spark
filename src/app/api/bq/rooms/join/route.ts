import { NextResponse } from "next/server";
import { rooms } from "@/lib/rooms";

export async function POST(req: Request) {
  try {
    const { accessId } = await req.json();

    if (!accessId) {
      return NextResponse.json(
        { success: false, error: "Access ID code is required." },
        { status: 400 }
      );
    }

    const cleanId = accessId.trim().toUpperCase();
    const room = rooms[cleanId];

    if (!room) {
      return NextResponse.json(
        { success: false, error: `Hackathon Room code '${cleanId}' does not exist or has expired.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      room,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to verify hackathon room." },
      { status: 500 }
    );
  }
}
