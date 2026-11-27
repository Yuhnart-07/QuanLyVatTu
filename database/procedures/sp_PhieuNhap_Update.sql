USE QLVT;
GO
CREATE OR ALTER PROCEDURE dbo.sp_PhieuNhap_Update
 @MAPN NCHAR(8), @MasoDDH NVARCHAR(8), @MANV INT, @ChiTietJSON NVARCHAR(MAX)
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 BEGIN TRY
  BEGIN TRANSACTION;
  IF NOT EXISTS(SELECT 1 FROM dbo.PhieuNhap WITH(UPDLOCK,HOLDLOCK) WHERE MAPN=@MAPN) THROW 50001,N'Phiếu nhập không tồn tại.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.DatHang WHERE MasoDDH=@MasoDDH) THROW 50002,N'Đơn đặt hàng không tồn tại.',1;
  CREATE TABLE #D(MAVT NCHAR(4) NOT NULL,SOLUONG INT NOT NULL,DONGIA FLOAT NOT NULL);
  INSERT #D SELECT MAVT,SOLUONG,DONGIA FROM OPENJSON(@ChiTietJSON) WITH(MAVT NCHAR(4) '$.mavt',SOLUONG INT '$.soluong',DONGIA FLOAT '$.dongia');
  IF NOT EXISTS(SELECT 1 FROM #D) THROW 50003,N'Chi tiết phiếu nhập không được rỗng.',1;
  IF EXISTS(SELECT 1 FROM #D WHERE SOLUONG<=0 OR DONGIA<0) THROW 50004,N'Số lượng hoặc đơn giá không hợp lệ.',1;
  IF EXISTS(SELECT MAVT FROM #D GROUP BY MAVT HAVING COUNT(*)>1) THROW 50005,N'Vật tư bị trùng trong chi tiết.',1;
  IF EXISTS(SELECT 1 FROM #D d LEFT JOIN dbo.CTDDH c ON c.MasoDDH=@MasoDDH AND c.MAVT=d.MAVT WHERE c.MAVT IS NULL) THROW 50006,N'Có vật tư không thuộc đơn đặt hàng.',1;
  -- Hoàn lại lượng nhập cũ trong kho và bỏ chi tiết cũ, tất cả trong cùng transaction.
  IF EXISTS(SELECT 1 FROM dbo.CTPN c JOIN dbo.Vattu v ON v.MAVT=c.MAVT WHERE c.MAPN=@MAPN AND v.Soluongton<c.SOLUONG)
    THROW 50007,N'Không thể hiệu chỉnh: tồn kho hiện tại không đủ để đảo lượng nhập cũ (hàng có thể đã xuất).',1;
  UPDATE v SET Soluongton=v.Soluongton-c.SOLUONG FROM dbo.Vattu v JOIN dbo.CTPN c ON c.MAVT=v.MAVT WHERE c.MAPN=@MAPN;
  DELETE dbo.CTPN WHERE MAPN=@MAPN;
  IF EXISTS(
   SELECT 1 FROM #D d JOIN dbo.CTDDH c ON c.MasoDDH=@MasoDDH AND c.MAVT=d.MAVT
   OUTER APPLY(SELECT SUM(x.SOLUONG) AS DaNhap FROM dbo.CTPN x JOIN dbo.PhieuNhap p ON p.MAPN=x.MAPN WHERE p.MasoDDH=@MasoDDH AND x.MAVT=d.MAVT) q
   WHERE d.SOLUONG > c.SOLUONG-ISNULL(q.DaNhap,0)
  ) THROW 50008,N'Số lượng hiệu chỉnh vượt số lượng còn lại của đơn đặt hàng.',1;
  UPDATE dbo.PhieuNhap SET MasoDDH=@MasoDDH,MANV=@MANV WHERE MAPN=@MAPN;
  INSERT dbo.CTPN(MAPN,MAVT,SOLUONG,DONGIA) SELECT @MAPN,MAVT,SOLUONG,DONGIA FROM #D;
  UPDATE v SET Soluongton=v.Soluongton+d.SOLUONG FROM dbo.Vattu v JOIN #D d ON d.MAVT=v.MAVT;
  COMMIT;
 END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH
END;
GO