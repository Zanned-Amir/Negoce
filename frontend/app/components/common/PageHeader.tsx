interface Props {
  icon: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export default function PageHeader({
  icon,
  title,
  description,
  actions,
}: Props) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#4f98a3]/10 flex items-center justify-center text-[#4f98a3]">
          {icon}
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-800">{title}</h1>
          {description && (
            <p className="text-sm text-gray-400 mt-0.5">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
