import { z } from "zod";
import { useState, useEffect } from "react";

const listeners = new WeakMap<object, Set<() => void>>();

function notify(target: object) {
  const subs = listeners.get(target);
  if (subs) {
    subs.forEach((callback) => callback());
  }
}

function subscribe(target: object, callback: () => void) {
  if (!listeners.has(target)) {
    listeners.set(target, new Set());
  }
  listeners.get(target)!.add(callback);

  return () => {
    listeners.get(target)?.delete(callback);
  };
}

export default function isthor<T extends z.ZodObject<any, any>>(
  schema: T,
  initialData?: z.infer<T>,
) {
  type Data = z.infer<T>;

  let _storage: Data = initialData ?? ({} as Data);

  const proxy = new Proxy(_storage, {
    get(target, prop) {
      return Reflect.get(target, prop);
    },
    set(target, prop, value) {
      const key = prop as keyof Data;

      try {
        const fieldSchema = schema.shape[key];
        if (fieldSchema) {
          fieldSchema.parse(value);
        }
      } catch (error) {
        console.error(
          `⚡ Isthor: Erro de validação na chave "${String(prop)}":`,
          error,
        );
        return false;
      }

      const success = Reflect.set(target, prop, value);

      if (success) {
        notify(proxy);
      }
      return success;
    },
  }) as Data;

  function useStore(): Data {
    const [, setTick] = useState(0);

    useEffect(() => {
      const unsub = subscribe(proxy, () => {
        setTick((t) => t + 1);
      });

      return unsub;
    }, []);

    return proxy;
  }

  return [proxy, useStore] as const;
}
