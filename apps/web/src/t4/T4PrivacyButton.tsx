import { useGT } from "gt-react";
import { ShieldCheckIcon } from "lucide-react";
import { memo } from "react";

import { SidebarMenuButton, SidebarMenuItem } from "../components/ui/sidebar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../components/ui/tooltip";
import { openT4Privacy } from "./t4Dialogs";

/** t4 fork: sidebar badge, left of the what's-new button, opening the "What T4 talks to" panel. */
export const T4PrivacyButton = memo(function T4PrivacyButton() {
  const label = useGT()("What T4 talks to");
  return (
    // ml-auto pins it right; [&+*]:ml-0 hands the free space to this item alone, like the
    // what's-new button does for the update control.
    <SidebarMenuItem className="ml-auto shrink-0 [&+*]:ml-0">
      <Tooltip>
        <TooltipTrigger
          render={<SidebarMenuButton aria-label={label} onClick={openT4Privacy} size="icon" />}
        >
          <ShieldCheckIcon />
        </TooltipTrigger>
        <TooltipPopup side="top">{label}</TooltipPopup>
      </Tooltip>
    </SidebarMenuItem>
  );
});
