import { defineCliConfig } from 'sanity/cli';

// Every value comes from studio/.env (see studio/.env.example) locally and from
// repository variables in GitHub Actions, never from the repo.
const env = process.env;

export default defineCliConfig({
  api: {
    projectId: env.SANITY_STUDIO_PROJECT_ID ?? '',
    dataset: env.SANITY_STUDIO_DATASET || 'production',
  },
  studioHost: env.SANITY_STUDIO_HOST,
  // Auto updates off, so the deployed editor runs the Sanity version in
  // package.json, the same as Nearby Tax.
  deployment: { appId: env.SANITY_STUDIO_APP_ID, autoUpdates: false },
});
