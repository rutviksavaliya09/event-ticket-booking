import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "./api";
import App from "./App";

vi.mock("./api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("App", () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ data: [] });
  });

  it("renders the login screen for a signed-out user", () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    render(<App />);
    expect(screen.getByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("opens an existing event in the edit form for an admin", async () => {
    const token = "header.eyJyb2xlIjoiYWRtaW4ifQ==.signature";
    const event = {
      id: 8,
      event_code: "EVT-8",
      name: "Jazz Evening",
      venue: "City Hall",
      category: "Music",
      event_datetime: "2027-01-02T18:00:00",
      ticket_price: 450,
      available_seats: 30,
    };
    api.get.mockResolvedValue({ data: [event] });
    vi.stubGlobal("localStorage", {
      getItem: () => token,
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));

    expect(await screen.findByRole("heading", { name: "Edit Event" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Jazz Evening");
    expect(screen.getByLabelText("Available seats")).toHaveValue(30);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/events", { params: {} }));
  });
});
