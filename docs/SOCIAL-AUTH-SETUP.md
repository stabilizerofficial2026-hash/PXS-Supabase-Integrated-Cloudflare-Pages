# Google and Apple sign-in setup

The PXS login page now calls Supabase Auth OAuth for `google` and `apple`. Email/password remains enabled.

## Supabase callback

Add this callback URL to both provider consoles:

`https://erwampzcvcsmftfqjwyi.supabase.co/auth/v1/callback`

In Supabase Dashboard → Authentication → URL Configuration, allow the production return URL:

`https://pxs-innovation-frontend-git.pages.dev/dashboard.html`

Add the Pages preview URL pattern only if you intend to test OAuth from previews.

## Google

1. In Google Cloud Console, configure the OAuth consent screen and create a Web application OAuth client.
2. Add the Supabase callback URL above as an Authorized redirect URI.
3. In Supabase Dashboard → Authentication → Sign In / Providers → Google, enable Google and enter the Client ID and Client Secret.

## Apple

1. In Apple Developer, create or configure a Services ID for Sign in with Apple and associate it with the relevant primary App ID.
2. Configure the website domain and return URL using the Supabase callback URL above.
3. Create the Sign in with Apple client secret (JWT).
4. In Supabase Dashboard → Authentication → Sign In / Providers → Apple, enable Apple and enter the Services ID, Team ID, Key ID and client secret.

Do not commit provider secrets to GitHub or put them in frontend code. Provider login is not active until valid provider credentials are saved in Supabase.
