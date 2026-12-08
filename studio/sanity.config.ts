import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';

import author from './schemas/author';
import post from './schemas/post';

export default defineConfig({
  name: 'default',
  title: 'Lathiya & Co',
  // From studio/.env (see studio/.env.example), never from the repo.
  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? '',
  dataset: process.env.SANITY_STUDIO_DATASET || 'production',
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title('Content')
          .items([
            S.documentTypeListItem('post')
              .title('Articles')
              .child(
                S.documentTypeList('post')
                  .title('Articles')
                  .defaultOrdering([{ field: 'publishDate', direction: 'desc' }]),
              ),
            S.documentTypeListItem('author').title('Authors'),
          ]),
    }),
    visionTool(),
  ],
  schema: { types: [post, author] },
});
