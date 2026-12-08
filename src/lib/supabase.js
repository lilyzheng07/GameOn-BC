import { createClient } from "@supabase/supabase-js";

/*
  The connection to the shared database. The two values come from .env.local
  (and from Vercel's environment variables when deployed): see .env.example.

  Without them `supabase` is null and the app runs exactly as before, on the
  sample data saved in this browser. So a missing key never shows a blank page.

  The publishable key is safe in the browser: the database only accepts the
  actions in supabase/schema.sql, which check who is asking.
*/
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key
  ? createClient(url, key, {
      // "implicit": the sign-in link carries the session itself, so it works in whichever
      // browser opens the email (Gmail on a laptop, the Outlook app's own browser...).
      // The library reads it from the address and clears it; our #/ routes then show Home.
      auth: { flowType: "implicit" },
    })
  : null;
