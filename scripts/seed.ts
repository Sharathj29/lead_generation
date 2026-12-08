import { bootstrap } from "../src/lib/db/bootstrap";

bootstrap()
  .then(() => {
    console.log("Database migrated and demo seed ensured.");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
