import assert from "node:assert/strict";
import { countUnreadAction, readEmailStates, saveInInbox } from "../src/lib/email-state";
import { startFakeNeon } from "./pg-fake";

const ana = "ana@x.com";

async function main() {
  const { db } = await startFakeNeon();
  // A table from before this column existed gains it on first use, without losing rows
  await db.exec(`CREATE TABLE emails (id text PRIMARY KEY, sender text NOT NULL, subject text NOT NULL, received_at timestamptz NOT NULL,
    unread boolean NOT NULL DEFAULT false, category text NOT NULL, classified_by text, user_email text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
    INSERT INTO emails (id, sender, subject, received_at, unread, category, user_email) VALUES
      ('a', 's', 'a', now(), true, 'acao', '${ana}'), ('b', 's', 'b', now(), true, 'acao', '${ana}'), ('c', 's', 'c', now(), true, 'acao', 'bia@x.com');`);

  const inbox = async (id: string) => (await readEmailStates(ana, ["a", "b", "c"])).get(id)?.inInbox;
  assert.equal(await inbox("a"), null); // unknown: the Gmail answer decides
  assert.equal(await countUnreadAction(ana), 2);

  await saveInInbox(ana, ["a", "c"], false);
  assert.equal(await inbox("a"), false);
  assert.equal(await inbox("b"), null);
  assert.equal(await countUnreadAction(ana), 1); // archived leaves the menu number
  assert.equal(await countUnreadAction("bia@x.com"), 1); // another account is untouched
  assert.equal(await inbox("c"), undefined);

  await saveInInbox(ana, ["a"], true);
  assert.equal(await inbox("a"), true);
  assert.equal(await countUnreadAction(ana), 2);
  await saveInInbox(ana, [], false);
  console.log("email-state-db: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
