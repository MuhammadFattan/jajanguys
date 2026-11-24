import StarRating from "@/components/StarRating";

export default function RatingSummary({ average = 0, count = 0 }) {
  if (!count) {
    return <span className="rating-summary-unrated">Belum ada rating</span>;
  }
  return (
    <span className="rating-summary">
      <StarRating value={average} readOnly label="Rating" />
      <b>{Number(average).toFixed(1)}</b>
      <small>({count})</small>
    </span>
  );
}
