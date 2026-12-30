import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

interface HarnessProps {
  initialOpen?: boolean;
  isConfirming?: boolean;
  confirmingLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

function DialogHarness({
  initialOpen = false,
  isConfirming = false,
  confirmingLabel = "Kaldırılıyor...",
  onConfirm = vi.fn(),
  onCancel,
}: HarnessProps) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Trigger Remove
      </button>
      <ConfirmDialog
        isOpen={open}
        title="Ürünü Sepetten Kaldır"
        description="MacBook Pro 14 ürününü sepetinizden kaldırmak istediğinize emin misiniz?"
        confirmLabel="Evet, Kaldır"
        cancelLabel="Vazgeç"
        confirmingLabel={confirmingLabel}
        isConfirming={isConfirming}
        onConfirm={onConfirm}
        onCancel={() => {
          onCancel?.();
          setOpen(false);
        }}
      />
    </div>
  );
}

describe("ConfirmDialog (FR-012, SC-002)", () => {
  it("renders nothing when isOpen is false", () => {
    render(
      <ConfirmDialog
        isOpen={false}
        title="Remove Item"
        description="Are you sure?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders accessible dialog attributes (role, aria-modal, aria-labelledby, aria-describedby)", () => {
    render(
      <ConfirmDialog
        isOpen={true}
        title="Remove Item from Cart"
        description="Are you sure you want to remove MacBook Pro 14?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");

    const labelledBy = dialog.getAttribute("aria-labelledby");
    const describedBy = dialog.getAttribute("aria-describedby");
    expect(labelledBy).toBeTruthy();
    expect(describedBy).toBeTruthy();

    expect(document.getElementById(labelledBy!)).toHaveTextContent("Remove Item from Cart");
    expect(document.getElementById(describedBy!)).toHaveTextContent(
      "Are you sure you want to remove MacBook Pro 14?",
    );
  });

  it("moves focus to Cancel button on open, traps focus with Tab/Shift+Tab, and restores focus on close", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByRole("button", { name: "Trigger Remove" });
    await user.click(trigger);

    const cancelBtn = screen.getByRole("button", { name: "Vazgeç" });
    const confirmBtn = screen.getByRole("button", { name: "Evet, Kaldır" });
    expect(cancelBtn).toHaveFocus();

    // Shift+Tab on first focusable element wraps to last (Confirm)
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(confirmBtn).toHaveFocus();

    // Tab on last focusable element wraps back to first (Cancel)
    fireEvent.keyDown(window, { key: "Tab", shiftKey: false });
    expect(cancelBtn).toHaveFocus();

    // Dismiss via Escape restores focus to the trigger button
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("dismisses on Cancel button click, Escape key, and backdrop click when not confirming", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    const { container, rerender } = render(
      <ConfirmDialog
        isOpen={true}
        title="Remove"
        description="Confirm?"
        confirmLabel="Yes"
        cancelLabel="Cancel"
        isConfirming={false}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    // Cancel button
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    // Escape key
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(2);

    // Backdrop click
    const backdrop = container.querySelector('[aria-hidden="true"]');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(onCancel).toHaveBeenCalledTimes(3);

    // Keep rerender valid with primary variant as well
    rerender(
      <ConfirmDialog
        isOpen={true}
        title="Confirm"
        description="Confirm?"
        confirmLabel="Yes"
        cancelLabel="Cancel"
        variant="primary"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("calls onConfirm on Confirm click, and disables buttons + blocks Escape/backdrop dismissal while isConfirming=true", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { container, rerender } = render(
      <ConfirmDialog
        isOpen={true}
        title="Remove"
        description="Confirm?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        confirmingLabel="Removing..."
        isConfirming={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <ConfirmDialog
        isOpen={true}
        title="Remove"
        description="Confirm?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        confirmingLabel="Removing..."
        isConfirming={true}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    const confirmingBtn = screen.getByRole("button", { name: "Removing..." });
    expect(cancelBtn).toBeDisabled();
    expect(confirmingBtn).toBeDisabled();

    // Escape and backdrop clicks must NOT dismiss while confirming
    fireEvent.keyDown(window, { key: "Escape" });
    const backdrop = container.querySelector('[aria-hidden="true"]');
    fireEvent.click(backdrop!);
    expect(onCancel).not.toHaveBeenCalled();
  });
});
