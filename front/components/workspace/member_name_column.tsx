import type { CellContext, ColumnDef } from "@tanstack/react-table";
import { Avatar, DataTable } from "@uday-tt/sparkle";

// The minimal row shape the name column needs.
interface MemberNameRow {
  name: string;
  email: string | null;
  image: string | null;
}

export function buildMemberNameColumn<TRow extends MemberNameRow>(): ColumnDef<
  TRow,
  string
> {
  return {
    id: "name" as const,
    header: "Name",
    enableSorting: true,
    accessorFn: (row) => row.name,
    // Members without a photo get their initials on a coloured disc (the
    // design's avatar), instead of the anonymous silhouette.
    cell: (info: CellContext<TRow, string>) => (
      <DataTable.CellContent>
        <Avatar
          visual={info.row.original.image ?? undefined}
          name={info.row.original.name}
          size="xs"
          isRounded
          className="mr-2"
        />
        <div>
          <div>{info.row.original.name}</div>
          {info.row.original.email &&
            info.row.original.email !== info.row.original.name && (
              <div className="text-xs text-muted-foreground">
                {info.row.original.email}
              </div>
            )}
        </div>
      </DataTable.CellContent>
    ),
  };
}
