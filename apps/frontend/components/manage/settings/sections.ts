/** The sections of the settings page, in list order (also the ?section= values). */
export const SETTINGS_SECTIONS = ["general", "orders", "cashdesk", "mycomanda", "print"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
