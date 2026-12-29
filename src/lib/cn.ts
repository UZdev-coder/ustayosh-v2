import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Teach tailwind-merge about the custom @theme type scale so combining a
 * component text-size token (for example text-title) with a text color
 * (for example text-ink) keeps both classes instead of dropping the size.
 */
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "micro",
            "caption",
            "caption-lg",
            "meta",
            "body-sm",
            "body",
            "title-sm",
            "title",
            "title-lg",
            "stat",
            "display-sm",
            "display",
            "display-lg",
            "display-xl",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}
