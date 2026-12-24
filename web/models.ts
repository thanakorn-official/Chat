import type { Model } from "./api";

export interface Group { provider: string; name: string; models: Model[] }

/** The provider in a model's id, such as `openai` in `openai/gpt-5`. */
export const providerOf = (id: string): string => id.split("/", 1)[0] ?? id;

/** Models under the provider they belong to. A provider that is listed itself, such as `claude`, means its own
    choice of model. */
export function grouped(models: readonly Model[], own: (name: string) => string): Group[] {
  const groups = new Map<string, Group>();
  for (const { id, name } of models) {
    const provider = providerOf(id);
    const group = groups.get(provider);
    if (!group) groups.set(provider, { provider, name, models: [{ id, name: id === provider ? own(name) : name }] });
    // The provider's name stands above them and need not be in each.
    else group.models.push({ id, name: name.startsWith(`${group.name} `) ? name.slice(group.name.length + 1) : name });
  }
  return [...groups.values()];
}

/** The model to ask: the one chosen before while it is still there, else the first. */
export const usable = (models: readonly Model[], wanted: string | null | undefined): string | null =>
  models.find((model) => model.id === wanted)?.id ?? models[0]?.id ?? null;
