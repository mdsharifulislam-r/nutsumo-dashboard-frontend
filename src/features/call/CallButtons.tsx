import { Button, Tooltip } from "antd";
import { Phone, Video } from "lucide-react";
import { requestCall, type CallType } from "./callClient";

interface CallButtonsProps {
  calleeId: string;
  name?: string;
  image?: string;
  role?: string;
  conversationId?: string;
  disabled?: boolean;
}

/** Voice and video call buttons. The call itself is handled by the CallManager in DashboardLayout. */
export function CallButtons({ disabled, ...target }: CallButtonsProps) {
  const call = (type: CallType) => requestCall({ ...target, type });
  const who = target.name || "this person";
  return (
    <div className="flex items-center gap-1">
      <Tooltip title={disabled ? "This account can't be called" : `Voice call ${who}`}>
        <Button size="small" icon={<Phone size={14} />} onClick={() => call("AUDIO")} disabled={disabled} aria-label={`Voice call ${who}`}>
          <span className="hidden sm:inline">Call</span>
        </Button>
      </Tooltip>
      <Tooltip title={disabled ? "This account can't be called" : `Video call ${who}`}>
        <Button size="small" icon={<Video size={14} />} onClick={() => call("VIDEO")} disabled={disabled} aria-label={`Video call ${who}`} />
      </Tooltip>
    </div>
  );
}
