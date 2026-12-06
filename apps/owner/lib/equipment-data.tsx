"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError } from "@warraunty/core/api";
import { buildEquipmentTree, type EquipmentNode } from "@warraunty/core/equipment";
import type { Product } from "@warraunty/core/types";
import { useSession } from "@/lib/auth/session";

/**
 * Loads the signed-in user's products ONCE — `GET /products`, the same call
 * the app makes for its own list — and shares the built tree with every page,
 * so moving between Equipment, Renewals and Analytics doesn't refetch.
 *
 * Read-only by design: this site never writes. Products are added, edited and
 * moved between machines in the app.
 */

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; products: Product[]; loadedAt: number };

interface EquipmentData {
  state: State;
  roots: EquipmentNode[];
  /** True when nothing has a parent yet — the tree is just a flat list. */
  flat: boolean;
  reload: () => void;
  reloading: boolean;
}

const EquipmentContext = createContext<EquipmentData | null>(null);

export function EquipmentProvider({ children }: { children: React.ReactNode }) {
  const { authFetch, status } = useSession();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reloading, setReloading] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await authFetch<{ items?: Product[] }>("/products");
      setState({ kind: "ready", products: response.items ?? [], loadedAt: Date.now() });
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof ApiError && error.status === 401
            ? "Your session has ended. Sign in again."
            : error instanceof Error
              ? error.message
              : "Something went wrong",
      });
    }
  }, [authFetch]);

  useEffect(() => {
    if (status === "authenticated") void load();
  }, [status, load]);

  const reload = useCallback(() => {
    setReloading(true);
    void load().finally(() => setReloading(false));
  }, [load]);

  const value = useMemo<EquipmentData>(() => {
    const products = state.kind === "ready" ? state.products : [];
    // `now` is captured at load time so every page agrees on what "18 days left" means.
    const roots = state.kind === "ready" ? buildEquipmentTree(products, state.loadedAt) : [];
    return {
      state,
      roots,
      flat: products.length > 0 && !products.some((product) => product.parentId),
      reload,
      reloading,
    };
  }, [state, reload, reloading]);

  return <EquipmentContext.Provider value={value}>{children}</EquipmentContext.Provider>;
}

export function useEquipment(): EquipmentData {
  const value = useContext(EquipmentContext);
  if (!value) throw new Error("useEquipment must be used inside EquipmentProvider");
  return value;
}
