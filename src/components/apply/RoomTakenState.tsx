export function RoomTakenState({
  onReturn,
}: Readonly<{ onReturn: () => void }>) {
  return (
    <div role="alert" className="member-state">
      <h3>Room was just claimed</h3>
      <p>
        Another applicant signed first. Your profile is saved and you can choose
        another room.
      </p>
      <button type="button" className="apply-primary" onClick={onReturn}>
        Return to room pool →
      </button>
    </div>
  );
}
