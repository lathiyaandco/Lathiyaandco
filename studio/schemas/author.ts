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
      title: 'LinkedIn URL',
      type: 'url',
      description: 'The byline name links here. Leave empty for no link.',
      validation: (Rule) => Rule.uri({ scheme: ['https'] }),
    }),
    defineField({
      name: 'photo',
      title: 'Photo',
      type: 'image',
      options: { hotspot: true },
      description: 'Square head-and-shoulders photo. Without one, the initials are shown.',
    }),
    defineField({
      name: 'focus',
      title: 'Writes about',
      type: 'string',
      description:
        'Completes "Writes about ...", e.g. "income tax for salaried people, NRIs and residents with foreign income". Subjects only, no claims of expertise.',
      validation: (Rule) => Rule.max(120),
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
