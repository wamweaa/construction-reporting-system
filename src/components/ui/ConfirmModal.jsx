import Modal from "./Modal.jsx";
import Button from "./Button.jsx";

export default function ConfirmModal({ title, body, confirmLabel = "Confirm", danger = false, loading = false, error, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}
           footer={<><Button variant="tertiary" onClick={onClose}>Cancel</Button><Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-[14px]">{body}</p>
      {error && <p role="alert" className="err mt-3">{error}</p>}
    </Modal>
  );
}
