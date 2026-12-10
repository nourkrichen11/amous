// Side-effect module: loads .env.local then .env into process.env.
//
// It must be the FIRST import of payload.config.ts. ES modules evaluate all
// imports before the importing file's own code runs, so calling dotenv in the
// body of payload.config.ts was too late for collections that read env vars
// at import time (Media.ts reads MEDIA_DIR). Under `next start` Next has
// already loaded .env, but CLI scripts (tsx/payload) have not: without this,
// uploads from scripts on the VPS landed inside the release folder and were
// lost on the next deploy.
import { config as loadEnv } from 'dotenv'

loadEnv({ path: '.env.local', quiet: true })
loadEnv({ quiet: true })
