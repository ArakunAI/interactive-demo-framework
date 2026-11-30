// The Worker: one Durable Object holds the room, and every request goes to src/api.js.
// Everything about the talk comes from demo.config.json: nothing here has a question,
// an option or a brand of its own.

import { DurableObject } from 'cloudflare:workers';
import raw from '../demo.config.json' with { type: 'json' };
import { handle } from './api.js';
import { loadConfig } from './config.js';
import { Room } from './room.js';

// A config with a mistake stops the deploy here, with the list of what is wrong.
const config = loadConfig(raw);

// One room per deployment. A new name starts an empty room on the current code; change it
// only between talks.
const ROOM = 'room';

export class DemoRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    this.room = new Room(config, {
      rows: (query, ...params) => sql.exec(query, ...params).toArray(),
      script: query => { sql.exec(query); },
    });
  }

  results(since) { return this.room.results(since); }
  feed(reactionSince, questionSince) { return this.room.feed(reactionSince, questionSince); }
  act(action, voter, body, ipHash) { return this.room.act(action, voter, body, ipHash); }
  questions() { return this.room.questions(); }
  setStage(stage) { return this.room.setStage(stage); }
  overlay() { return this.room.overlay(); }
  setOverlay(body) { return this.room.setOverlay(body); }
  reset() { return this.room.reset(); }
}

export default {
  fetch(request, env) {
    return handle(request, env, env.ROOM.get(env.ROOM.idFromName(ROOM)), config);
  },
};
