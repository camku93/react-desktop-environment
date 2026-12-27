import config from "../../site.config.js";
import { resetSite } from "../boot.js";
import ConfirmDialog from "./desktop/ConfirmDialog.jsx";

export default function ResetDialog({ onCancel }) {
  return (
    <ConfirmDialog
      title={`Reset ${config.name}`}
      text={`This erases every file, folder, account and setting you've changed, including the trash, and starts ${config.name} over. It can't be undone.`}
      action="Reset"
      careful
      onCancel={onCancel}
      onConfirm={resetSite}
    />
  );
}
