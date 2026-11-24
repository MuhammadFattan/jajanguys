"use client";

import { Star } from "lucide-react";

export default function StarRating({
  value = 0,
  onChange,
  label = "Rating",
  readOnly = false,
}) {
  return (
    <span
      className={`star-rating ${readOnly ? "star-rating-readonly" : ""}`}
      role={readOnly ? "img" : "group"}
      aria-label={readOnly ? `${label}: ${value} dari 5` : label}
    >
      {[1, 2, 3, 4, 5].map((star) =>
        readOnly ? (
          <Star
            key={star}
            size={16}
            fill={star <= value ? "currentColor" : "none"}
            aria-hidden="true"
          />
        ) : (
          <button
            key={star}
            type="button"
            aria-label={`${label} ${star} dari 5`}
            aria-pressed={value === star}
            onClick={() => onChange(star)}
          >
            <Star
              size={20}
              fill={star <= value ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
        ),
      )}
    </span>
  );
}
