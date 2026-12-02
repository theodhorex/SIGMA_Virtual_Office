#!/usr/bin/env node
/**
 * Load test sederhana untuk server realtime Socket.IO (target: 50 pengguna online).
 * Jalankan setelah server realtime dan database aktif:
 *   REALTIME_URL=http://localhost:3001 REALTIME_TOKEN_SECRET=... node scripts/load-test-realtime.mjs
 */
import { SignJWT } from "jose";
import { io } from "socket.io-client";

const BOT_COUNT = Number(process.env.BOT_COUNT ?? 50);
const REALTIME_URL = process.env.REALTIME_URL ?? "http://localhost:3001";
const SECRET = new TextEncoder().encode(
  process.env.REALTIME_TOKEN_SECRET ?? "dev-realtime-secret-ubah-di-prod",
);

async function createBotToken(index) {
  return new SignJWT({
    displayName: `Bot-${index}`,
    role: "MEMBER",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(`loadtest-bot-${index}`)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(SECRET);
}

async function run() {
  console.log(`Memulai load test ${BOT_COUNT} bot ke ${REALTIME_URL}...`);
  const sockets = [];
  let connected = 0;

  for (let i = 0; i < BOT_COUNT; i++) {
    const token = await createBotToken(i);
    const socket = io(REALTIME_URL, {
      auth: { token },
      transports: ["websocket"],
    });
    socket.on("connect", () => {
      connected += 1;
      socket.emit("room:join", { roomId: "lobby" });
    });
    sockets.push(socket);
  }

  await new Promise((resolve) => setTimeout(resolve, 4000));
  console.log(`Bot terhubung: ${connected}/${BOT_COUNT}`);

  for (const socket of sockets) {
    socket.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
