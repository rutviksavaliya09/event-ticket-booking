import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "./api";
import App from "./App";

const originalWindowStorage = Object.getOwnPropertyDescriptor(window, "localStorage");

vi.mock("./api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalWindowStorage) {
    Object.defineProperty(window, "localStorage", originalWindowStorage);
  } else {
    delete window.localStorage;
  }
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function stubLocalStorage(token) {
  const storage = {
    getItem: () => token,
    setItem: vi.fn(),
    removeItem: vi.fn(),
  };
  vi.stubGlobal("localStorage", storage);
  Object.defineProperty(window, "localStorage", { configurable: true, value: storage });
}

describe("App", () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ data: [] });
  });

  it("renders the login screen for a signed-out user", () => {
    stubLocalStorage(null);
    render(<App />);
    expect(screen.getByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("lists all managed events and opens an existing event in the edit form", async () => {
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
    stubLocalStorage(token);

    render(<App />);

    expect(await screen.findByRole("heading", { name: "Jazz Evening" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Jazz Evening" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add seats" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Manage events" }));
    expect(await screen.findByRole("button", { name: "View Jazz Evening" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add seats" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View Jazz Evening" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("City Hall");
    fireEvent.click(screen.getByRole("button", { name: "Close event details" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Jazz Evening" }));

    expect(await screen.findByRole("heading", { name: "Edit event" })).toBeInTheDocument();
    expect(screen.getByLabelText("Event name *")).toHaveValue("Jazz Evening");
    expect(screen.getByLabelText("Available seats *")).toHaveValue(30);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/events", { params: {} }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/events/manage"));
  });

  it("shows registered users and their booking details to admins", async () => {
    const token = "header.eyJyb2xlIjoiYWRtaW4ifQ==.signature";
    api.get.mockImplementation((path) => Promise.resolve({
      data: path === "/api/users/manage"
        ? [{
            id: 12,
            name: "Jordan Lee",
            email: "jordan@example.com",
            role: "user",
            created_at: "2026-01-02T10:00:00",
            bookings: [{
              id: 31,
              tickets: 3,
              total_price: 1350,
              booked_at: "2026-01-03T11:00:00",
              status: "confirmed",
              event: {
                id: 8,
                event_code: "EVT-8",
                name: "Jazz Evening",
                venue: "City Hall",
                event_datetime: "2027-01-02T18:00:00",
              },
            }],
          }]
        : [],
    }));
    stubLocalStorage(token);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Manage users" }));

    expect(await screen.findByRole("heading", { name: "Manage users" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Jordan Lee" })).toBeInTheDocument();
    expect(screen.getByText("jordan@example.com")).toBeInTheDocument();
    expect(screen.getByText("Jazz Evening")).toBeInTheDocument();
    expect(screen.getByText("3", { selector: "td" })).toBeInTheDocument();
    expect(screen.getByText("₹1,350", { selector: "td" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/api/users/manage");
  });

  it("shows event details and disables booking when no seats remain", async () => {
    const token = "header.eyJyb2xlIjoidXNlciJ9.signature";
    api.get.mockResolvedValue({
      data: [{
        id: 12,
        event_code: "SOLD-OUT",
        name: "Late Night Jazz",
        venue: "Blue Room",
        category: "Music",
        event_datetime: "2027-01-02T18:00:00",
        ticket_price: 450,
        available_seats: 0,
      }],
    });
    stubLocalStorage(token);
    expect(window.localStorage.getItem("token")).toBe(token);

    render(<App />);

    expect(await screen.findByRole("heading", { name: "Late Night Jazz" })).toBeInTheDocument();
    expect(screen.getByText("Sold out", { selector: ".seat-count" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(screen.getByLabelText("Tickets for Late Night Jazz")).toBeDisabled();
  });

  it("shows why an event with bookings cannot be deleted", async () => {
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
    api.delete.mockRejectedValue({
      response: { data: { detail: "Cannot delete an event with existing bookings" } },
    });
    stubLocalStorage(token);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Manage events" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Jazz Evening" }));

    expect(await screen.findByText("Cannot delete an event with existing bookings")).toBeInTheDocument();
    expect(screen.getByText("Jazz Evening", { selector: "strong" })).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith("/api/events/8");
  });
});
