import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { download, getErrorMessage } from "@/lib/api-client";
import { toast } from "@/stores/toast";
import { Button } from "./button";

interface CsvExportButtonProps {
  path: string;
  query?: object;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function CsvExportButton({
  path,
  query,
  label = "导出 CSV",
  disabled,
  className,
}: CsvExportButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    if (loading || disabled) return;
    setLoading(true);
    try {
      await download(path, { query });
      toast.success("导出已开始", "文件会由浏览器自动下载。");
    } catch (error) {
      toast.error("导出失败", getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={disabled || loading}
      onClick={() => void handleExport()}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      {label}
    </Button>
  );
}
