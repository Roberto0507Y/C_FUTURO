import { addUiNotification } from "./uiNotifications";
export type CartItem = {
  course_id: number;
  name: string;
  price: number;
  image?: string | null;
  teacher_name?: string | null;
  teacher_lastname?: string | null;
};

const CART_KEY = "lms_cart";
const CART_EVENT = "cart:changed";

function safeParse(json: string | null): CartItem[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v
      .map((x) => {
        const course_id = Number((x as any)?.course_id);
        const name = String((x as any)?.name || "");
        const price = Number((x as any)?.price || 0);
        const image = ((x as any)?.image ?? null) as string | null;
        const teacher_name = ((x as any)?.teacher_name ?? null) as string | null;
        const teacher_lastname = ((x as any)?.teacher_lastname ?? null) as string | null;

        if (!Number.isFinite(course_id) || !name) return null;
        return { course_id, name, price: Number.isFinite(price) ? price : 0, image, teacher_name, teacher_lastname } as CartItem;
      })
      .filter(Boolean) as CartItem[];
  } catch {
    return [];
  }
}

function emit(items: CartItem[]) {
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: { items } }));
}

export function getCartItems(): CartItem[] {
  return safeParse(localStorage.getItem(CART_KEY));
}

export function setCartItems(items: CartItem[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  emit(items);
}

export function clearCart() {
  localStorage.removeItem(CART_KEY);
  emit([]);
  addUiNotification({ title: "Carrito vaciado" });
}

export function addToCart(item: CartItem) {
  const items = getCartItems();
  if (items.some((x) => Number(x.course_id) === Number(item.course_id))) return;
  setCartItems([item, ...items]);
  addUiNotification({ title: "Agregado al carrito", body: item.name, href: "/checkout" });
}

export function removeFromCart(courseId: number) {
  const items = getCartItems().filter((x) => Number(x.course_id) !== Number(courseId));
  setCartItems(items);
  addUiNotification({ title: "Curso removido del carrito" });
}

export function cartCount(): number {
  return getCartItems().length;
}

export function cartTotal(): number {
  return getCartItems().reduce((s, x) => s + Number(x.price || 0), 0);
}

export function subscribeCart(cb: (items: CartItem[]) => void) {
  const onCustom = (e: Event) => {
    const ce = e as CustomEvent;
    cb((ce.detail && ce.detail.items) || []);
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== CART_KEY) return;
    cb(getCartItems());
  };

  window.addEventListener(CART_EVENT, onCustom);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(CART_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}



