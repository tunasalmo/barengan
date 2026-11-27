"use client";

import { useEffect } from "react";
import { useFormState } from "react-dom";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { memberOperationAction, type MemberState } from "@/app/actions/members";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PlanMember } from "@/lib/types";

const initial: MemberState = { error: null };

/** Menu kelola anggota (owner): peran, pemegang dana, transfer, keluarkan. */
export function MemberActions({
  planId,
  member,
  usesFund,
}: {
  planId: string;
  member: PlanMember;
  usesFund: boolean;
}) {
  const [state, action] = useFormState(memberOperationAction, initial);
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const hidden = (
    <>
      <input type="hidden" name="plan_id" value={planId} />
      <input type="hidden" name="user_id" value={member.user_id} />
    </>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Kelola anggota">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <form action={action}>
          {hidden}
          <input type="hidden" name="op" value="role" />
          <input type="hidden" name="role" value={member.role === "treasurer" ? "member" : "treasurer"} />
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full text-left">
              {member.role === "treasurer" ? "Jadikan anggota" : "Jadikan bendahara"}
            </button>
          </DropdownMenuItem>
        </form>

        {usesFund ? (
          <form action={action}>
            {hidden}
            <input type="hidden" name="op" value="fund_holder" />
            <DropdownMenuItem asChild>
              <button type="submit" className="w-full text-left">Tunjuk pemegang dana</button>
            </DropdownMenuItem>
          </form>
        ) : null}

        <DropdownMenuSeparator />

        <form
          action={action}
          onSubmit={(e) => {
            if (!window.confirm("Transfer kepemilikan plan ke anggota ini?")) e.preventDefault();
          }}
        >
          {hidden}
          <input type="hidden" name="op" value="transfer" />
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full text-left">Transfer kepemilikan</button>
          </DropdownMenuItem>
        </form>

        <form
          action={action}
          onSubmit={(e) => {
            if (!window.confirm("Keluarkan anggota ini dari plan?")) e.preventDefault();
          }}
        >
          {hidden}
          <input type="hidden" name="op" value="remove" />
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full text-left text-danger">Keluarkan</button>
          </DropdownMenuItem>
        </form>

        {state.error ? <div className="px-2 py-1.5 text-xs text-danger">{state.error}</div> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}