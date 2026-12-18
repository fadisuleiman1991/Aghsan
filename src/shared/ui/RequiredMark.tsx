/** Visual marker. Use native required or aria-required on the actual control. */
export default function RequiredMark() {
  return (
    <span aria-hidden="true" className="required-mark">
      {" *"}
    </span>
  );
}
