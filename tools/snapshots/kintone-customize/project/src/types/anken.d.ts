declare namespace kintone.types {
  interface Anken {
    案件名: kintone.fieldTypes.SingleLineText;
    取引先コード: kintone.fieldTypes.SingleLineText;
    取引先名: kintone.fieldTypes.SingleLineText;
    支払条件: kintone.fieldTypes.SingleLineText;
    確度: kintone.fieldTypes.DropDown;
    受注予定日: kintone.fieldTypes.Date;
    小計: kintone.fieldTypes.Number;
    消費税: kintone.fieldTypes.Number;
    合計: kintone.fieldTypes.Number;
    備考: kintone.fieldTypes.MultiLineText;

    担当者: kintone.fieldTypes.UserSelect;
    見積書: kintone.fieldTypes.File;
    見積明細: {
      type: "SUBTABLE";
      value: Array<{
        id: string;
        value: {
          品名: kintone.fieldTypes.SingleLineText;
          単価: kintone.fieldTypes.Number;
          数量: kintone.fieldTypes.Number;
          税率: kintone.fieldTypes.DropDown;
          金額: kintone.fieldTypes.Number;
        };
      }>;
    };
  }
  interface SavedAnken extends Anken {
    $id: kintone.fieldTypes.Id;
    $revision: kintone.fieldTypes.Revision;
    作成者: kintone.fieldTypes.Creator;
    更新者: kintone.fieldTypes.Modifier;
    レコード番号: kintone.fieldTypes.RecordNumber;
    作成日時: kintone.fieldTypes.CreatedTime;
    更新日時: kintone.fieldTypes.UpdatedTime;
  }
}
