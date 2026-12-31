import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const db = new PGlite();
try {
  await db.exec(
    "create role service_role bypassrls; create role anon; create role authenticated;",
  );
  const setup = await readFile(new URL("./setup.sql", import.meta.url), "utf8");
  await db.exec(setup);
  await db.exec(setup);
  const devSetup = await readFile(
    new URL("./dev-wishes.sql", import.meta.url),
    "utf8",
  );
  await db.exec(devSetup);
  await db.exec(devSetup);
  const request = randomUUID();
  const save = async (id, message = "Happy anniversary!") =>
    (
      await db.query("select save_dev_wish('anniversary',$1,$2) as status", [
        id,
        message,
      ])
    ).rows[0].status;
  await db.exec("set role anon");
  assert.equal(
    (
      await db.query("select save_dev_wish('new-year',$1,'test') as status", [
        randomUUID(),
      ])
    ).rows[0].status,
    "invalid",
  );
  await assert.rejects(
    db.query("select * from dev_greeting_wishes"),
    /permission denied/,
  );
  await assert.rejects(
    db.query("insert into dev_greeting_wishes default values"),
    /permission denied/,
  );
  assert.equal(await save(request, "  "), "invalid");
  assert.equal(await save(request), "saved");
  assert.equal(await save(request), "saved");
  assert.equal(await save(request, "changed"), "invalid");
  assert.equal(await save(randomUUID()), "limited");
  await db.exec("reset role");
  const { rows } = await db.query(
    "select message, created_at between now() - interval '1 minute' and clock_timestamp() as recent from dev_greeting_wishes",
  );
  assert.deepEqual(rows, [{ message: "Happy anniversary!", recent: true }]);
  console.log(
    "Development wish timestamp, isolation, deduplication and quota passed",
  );
  const config = await readFile(
    new URL("../cards/anniversary.json", import.meta.url),
    "utf8",
  );
  await db.query(
    "insert into greeting_cards(slug,config) values('sample',$1)",
    [config],
  );
  const submit = async (id, message = "hello", mail = true) =>
    (
      await db.query(
        "select reserve_greeting_wish('sample',$1,$2,$3) as result",
        [id, message, mail],
      )
    ).rows[0].result;
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(submit(randomUUID()), /permission denied/);
    await assert.rejects(
      db.query("select * from greeting_wishes"),
      /permission denied/,
    );
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  const id = randomUUID();
  assert.equal(await submit(id), "invalid");
  await db.exec("update greeting_cards set published=true");
  assert.equal(await submit(id, " "), "invalid");
  assert.equal(await submit(id), "send");
  assert.equal(await submit(id), "retry");
  assert.equal(await submit(id, "changed"), "invalid");
  assert.equal(await submit(randomUUID()), "limited");
  await db.exec(
    "update greeting_wishes set attempted_at=now()-interval '1 minute',email_status='failed'",
  );
  assert.equal(await submit(id), "send");
  await db.exec(
    "update greeting_wishes set email_status='accepted',created_at=now()-interval '1 minute'",
  );
  assert.equal(await submit(id), "accepted");
  assert.equal(await submit(randomUUID(), "only save", false), "saved");
  assert.equal(
    (await db.query("select * from greeting_wishes")).rows.length,
    2,
  );
  console.log(
    "Postgres setup, permissions, publishing, throttling, retries and storage passed",
  );
} finally {
  await db.close();
}
