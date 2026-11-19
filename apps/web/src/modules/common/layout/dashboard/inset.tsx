/** Readable content column for dashboard screens that own their page header. */
export const dashboardPageClassName =
  "flex w-full max-w-4xl flex-col gap-6 py-6";

export const DashboardInset = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-start gap-6 p-6 lg:p-8">
      {children}
    </div>
  );
};
