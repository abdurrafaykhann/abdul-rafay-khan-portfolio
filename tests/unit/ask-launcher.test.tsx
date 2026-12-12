import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/ask/AskChatLazy", () => ({
  AskChatLazy: () => <div data-testid="chat" />,
}));

import { AskLauncher } from "@/components/ask/AskLauncher";

describe("the Ask robot", () => {
  it("is a button named 'Ask my AI' that opens and closes the chat", () => {
    render(<AskLauncher />);
    const button = screen.getByRole("button", { name: "Ask my AI" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveClass("ask-robot");

    fireEvent.click(button);
    expect(
      screen.getByRole("dialog", { name: "Ask my AI" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("chat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("draws the robot in the site's colours and hides the art from screen readers", () => {
    const { container } = render(<AskLauncher />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    const markup = svg.outerHTML.toUpperCase();
    for (const colour of [
      "#7621B0",
      "#B600A8",
      "#BE4C00",
      "#18011F",
      "#D7E2EA",
    ]) {
      expect(markup).toContain(colour);
    }
  });

  it("holds a banner that says what it is for", () => {
    const { container } = render(<AskLauncher />);
    expect(container.querySelector("svg text")?.textContent).toBe("ASK MY AI");
  });

  it("stays in its corner: it never roams around the screen", () => {
    const { container } = render(<AskLauncher />);
    const button = container.querySelector<HTMLElement>(".ask-robot")!;
    window.dispatchEvent(new Event("scroll"));
    expect(button.style.transform).toBe("");
  });
});
