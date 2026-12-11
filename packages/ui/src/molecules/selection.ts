// What a row chosen in a list, and the entry of the sidebar that is open, look like (D148): pale green
// under the text, hovered too, so the selection does not turn grey under the pointer. Added after a
// row's own classes, so that cn lets it win over their hover.
export const SELECTED_ROW = 'bg-selected hover:bg-selected';

// The same on a SidebarMenuButton, whose vendored classes paint the active entry with sidebar-accent,
// the grey of a hovered one.
export const SELECTED_ENTRY = 'data-active:bg-selected data-active:hover:bg-selected';
