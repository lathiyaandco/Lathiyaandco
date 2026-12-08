/**
 * A person who writes or reviews articles. Add, edit or delete authors in the
 * studio; an author still chosen on a published article cannot be deleted.
 */
import { defineField, defineType } from 'sanity';

export default defineType({
  name: 'author',
  title: 'Author',
  type: 'document',

  fields: [
    defineField({
      name: 'name',
      title: 'Full name',
      type: 'string',
      description: 'As shown in the byline, e.g. CA Niraj Lathiya.',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'credential',
      title: 'Credential line',
      type: 'string',
      description:
        'Shown under the name. A partner: "Chartered Accountant · ICAI M. No. <number>". A member without a certificate of practice must not appear to practise with the firm: e.g. "Member, ICAI (not in practice)".',
    }),
    defineField({
      name: 'linkedin',
      title: 'Profile link',
      type: 'url',
      description: 'The byline name links here: a LinkedIn URL, or a page on this site such as /about. Leave empty for no link.',
      validation: (Rule) => Rule.uri({ scheme: ['https'], allowRelative: true }),
    }),
    defineField({
      name: 'bio',
      title: 'Bio',
      type: 'text',
      rows: 4,
      description:
        'Shown in the "About the author" box. Factual only: ICAI does not allow professional attainments of the member or firm in an article.',
    }),
  ],

  preview: {
    select: { title: 'name', subtitle: 'credential' },
  },
});
