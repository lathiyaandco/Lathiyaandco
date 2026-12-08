/**
 * An article on /resources. Rendered by scripts/build.mjs: keep the category
 * values below in step with CATEGORIES there.
 */
import { defineArrayMember, defineField, defineType } from 'sanity';

const CATEGORIES = [
  { title: 'Income Tax', value: 'income-tax' },
  { title: 'Tax Audit', value: 'audit' },
  { title: 'Advisory', value: 'advisory' },
];

const today = () => new Date().toISOString().slice(0, 10);

export default defineType({
  name: 'post',
  title: 'Article',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'extras', title: 'Summary and FAQs' },
    { name: 'meta', title: 'Dates and people' },
  ],

  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'content',
      description: 'Write it the way someone would search for it.',
      validation: (Rule) => Rule.required().max(70),
    }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      type: 'slug',
      group: 'content',
      description:
        'The article lives at /resources/<slug>. Settle it before the first publish and never change it after.',
      options: { source: 'title', maxLength: 96 },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'description',
      title: 'Description',
      type: 'text',
      rows: 3,
      group: 'content',
      description: 'Meta description and card text. 120 to 165 characters.',
      validation: (Rule) =>
        Rule.required()
          .min(120)
          .warning('Short. Aim for 120 to 165 characters.')
          .max(165)
          .error('Too long. It will be cut off in search results.'),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      group: 'content',
      options: { list: CATEGORIES, layout: 'radio' },
      initialValue: 'income-tax',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'heroImage',
      title: 'Hero image',
      type: 'image',
      group: 'content',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          validation: (Rule) => Rule.required(),
        }),
        defineField({ name: 'caption', title: 'Caption', type: 'string' }),
      ],
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'array',
      group: 'content',
      description: 'Use Heading for each main section; they form the table of contents.',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [
            { title: 'Paragraph', value: 'normal' },
            { title: 'Heading', value: 'h2' },
            { title: 'Subheading', value: 'h3' },
            { title: 'Quote', value: 'blockquote' },
          ],
          lists: [
            { title: 'Bullets', value: 'bullet' },
            { title: 'Numbered', value: 'number' },
          ],
          marks: {
            decorators: [
              { title: 'Bold', value: 'strong' },
              { title: 'Italic', value: 'em' },
            ],
            annotations: [
              defineArrayMember({
                name: 'link',
                title: 'Link',
                type: 'object',
                fields: [
                  defineField({
                    name: 'href',
                    title: 'Address',
                    type: 'string',
                    description: 'A page on this site starts with /, another site with https://.',
                    validation: (Rule) =>
                      Rule.required().custom((href) =>
                        typeof href === 'string' && /^(\/|#|https:\/\/|mailto:)/.test(href)
                          ? true
                          : 'Start with / for this site, or https:// for another.',
                      ),
                  }),
                ],
              }),
            ],
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'table',
          title: 'Table',
          fields: [
            defineField({
              name: 'rows',
              title: 'Rows',
              type: 'array',
              description: 'The first row is the header.',
              of: [
                defineArrayMember({
                  type: 'object',
                  name: 'row',
                  fields: [defineField({ name: 'cells', title: 'Cells', type: 'array', of: [{ type: 'string' }] })],
                  preview: {
                    select: { cells: 'cells' },
                    prepare: ({ cells }) => ({ title: (cells ?? []).join(' | ') }),
                  },
                }),
              ],
              validation: (Rule) => Rule.required().min(2),
            }),
            defineField({ name: 'caption', title: 'Caption', type: 'string' }),
          ],
          preview: {
            select: { rows: 'rows', caption: 'caption' },
            prepare: ({ rows, caption }) => ({
              title: caption || (rows?.[0]?.cells ?? []).join(' | ') || 'Table',
              subtitle: `Table, ${rows?.length ?? 0} rows`,
            }),
          },
        }),
      ],
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: 'tldr',
      title: 'TL;DR',
      type: 'text',
      rows: 4,
      group: 'extras',
      description: 'Optional. A short summary box at the top.',
    }),
    defineField({
      name: 'quickAnswer',
      title: 'Quick answer',
      type: 'text',
      rows: 4,
      group: 'extras',
      description: 'Optional. A two to three sentence direct answer to the title.',
    }),
    defineField({
      name: 'faqs',
      title: 'FAQs',
      type: 'array',
      group: 'extras',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'faq',
          fields: [
            defineField({ name: 'question', type: 'string', validation: (Rule) => Rule.required() }),
            defineField({
              name: 'answer',
              type: 'text',
              rows: 4,
              validation: (Rule) => Rule.required(),
            }),
          ],
          preview: { select: { title: 'question' } },
        }),
      ],
    }),

    defineField({
      name: 'author',
      title: 'Written by',
      type: 'reference',
      to: [{ type: 'author' }],
      group: 'meta',
      description: 'Pick from Authors. Add a new person there first.',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'reviewer',
      title: 'Reviewed by',
      type: 'reference',
      to: [{ type: 'author' }],
      group: 'meta',
      description: 'Optional. Ignored if it is the same person as the author.',
    }),
    defineField({
      name: 'publishDate',
      title: 'Publish date',
      type: 'date',
      group: 'meta',
      initialValue: today,
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'updatedDate',
      title: 'Updated date',
      type: 'date',
      group: 'meta',
      description: 'Only when the content itself changed.',
    }),
  ],

  orderings: [
    {
      title: 'Publish date, newest',
      name: 'publishDateDesc',
      by: [{ field: 'publishDate', direction: 'desc' }],
    },
  ],

  preview: {
    select: { title: 'title', category: 'category', date: 'publishDate', media: 'heroImage' },
    prepare: ({ title, category, date, media }) => ({
      title,
      media,
      subtitle: [CATEGORIES.find((c) => c.value === category)?.title, date]
        .filter(Boolean)
        .join(', '),
    }),
  },
});
