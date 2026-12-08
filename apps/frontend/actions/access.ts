"use server";

import type { CreateApiKeyInput } from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { ApiKey, BackendSession, CreatedApiKey, Role, User } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export async function getUsers(): Promise<User[]> {
  return fetchApi<User[]>(API.USERS.ALL);
}

export async function getRoles(): Promise<Role[]> {
  return fetchApi<Role[]>(API.ROLES.ALL);
}

export async function createUser(data: { username: string; password: string; roleId: string }) {
  return attempt(async () => {
    const r = await fetchApi<User>(API.USERS.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione dell'utente");
}

export async function patchUser(id: string, data: { role?: string; username?: string; password?: string }) {
  return attempt(async () => {
    const r = await fetchApi<User>(API.USERS.BY_ID(id), json("PATCH", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio dell'utente");
}

export async function deleteUser(id: string) {
  return attempt(async () => {
    await fetchApi(API.USERS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione dell'utente");
}

export async function getApiKeys(): Promise<ApiKey[]> {
  return fetchApi<ApiKey[]>(API.API_KEYS.ALL);
}

export async function createApiKey(data: CreateApiKeyInput) {
  return attempt(async () => {
    const r = await fetchApi<CreatedApiKey>(API.API_KEYS.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione della chiave");
}

export async function revokeApiKey(id: string) {
  return attempt(async () => {
    await fetchApi(API.API_KEYS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nella revoca della chiave");
}

export async function getMySessions(): Promise<BackendSession[]> {
  return fetchApi<BackendSession[]>(API.AUTH.SESSIONS);
}

export async function revokeSession(id: string) {
  return attempt(async () => {
    await fetchApi(API.AUTH.SESSION_BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nella revoca della sessione");
}
