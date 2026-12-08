import { migrate } from "@/lib/db";
import { ensureSeeded } from "@/lib/demo/seed";

let ready: Promise<void> | null = null;

export async function bootstrap() {
  if (!ready) {
    ready = (async () => {
      await migrate();
      await ensureSeeded();
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
