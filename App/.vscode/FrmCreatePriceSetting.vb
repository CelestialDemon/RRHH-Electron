Imports System.ComponentModel
Imports System.Globalization
Imports System.Windows.Forms.VisualStyles.VisualStyleElement
Imports MySql.Data.MySqlClient
Imports Mysqlx.Resultset
Imports Org.BouncyCastle.Crypto.Agreement
Imports Org.BouncyCastle.Crypto.Macs

Public Class frmCreatePriceSetting
    Dim IdBudget As String
    Dim dtCompanyCode As New DataTable
    Dim dtCustomerPlantCode As New DataTable
    Dim dtProductCode As New DataTable
    Dim dtCurrentPrice As New DataTable
    Dim conString As String = ""
    Const Coma = ","
    Const ComillaSimple = "'"
    Private Sub frmCreatePriceSetting_Load(sender As Object, e As EventArgs) Handles MyBase.Load

        txtOriginalScenario.Text = FrmBudgetPriceChanges.cbBudgetScenarios.SelectedItem
        IdBudget = FrmBudgetPriceChanges.cbBudgetScenarios.SelectedItem
        IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)
        CleanForm()
        get_dtCompanyCode()
        get_dtCustomerPlantCode()
        get_dtProductCode()
        get_dtCurrentPrice()
        load_ComboBoxes()
        ' Asignar el DataTable al ComboBox
        cbCompanyCode.DataSource = dtCompanyCode
        cbCompanyCode.DisplayMember = "CompanyCode" ' Columna a mostrar
        cbCompanyCode.ValueMember = "CompanyCode"     ' Columna con el valor real
    End Sub
    Private Sub CleanForm()
        CurrentPrice.Text = ""
        txtAmount.Text = ""
        txtPercent.Text = ""
        cbIdPriceChangesType.Text = ""
        txtFromDate.Text = ""
        txtToDate.Text = ""
        txtNotes.Text = ""
    End Sub

    Private Sub get_dtCurrentPrice()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                        & " FROM ActualSalesPrice ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCurrentPrice.Clear()
                        sda.Fill(dtCurrentPrice)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub
    Private Sub get_dtCompanyCode()

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode " _
                                                        & " FROM DeftaParts ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCompanyCode.Clear()
                        sda.Fill(dtCompanyCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try

    End Sub
    Private Sub get_dtCustomerPlantCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, CustomerPlantCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY CustomerPlantCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCustomerPlantCode.Clear()
                        sda.Fill(dtCustomerPlantCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub
    Private Sub get_dtProductCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, ProductCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY ProductCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtProductCode.Clear()
                        sda.Fill(dtProductCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub cbCompanyCode_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbCompanyCode.SelectedIndexChanged
        If (cbCompanyCode.SelectedIndex <> -1) Then
            Dim row() As DataRow
            Dim SelectSentence As String = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple
            row = dtProductCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbProductCode.DataSource = row.CopyToDataTable
                cbProductCode.DisplayMember = "ProductCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
            row = dtCustomerPlantCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbCustomerPlantCode.DataSource = row.CopyToDataTable
                cbCustomerPlantCode.DisplayMember = "CustomerPlantCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
            SelectSentence = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple & " AND CustomerPlantCode =  " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple
            row = dtCurrentPrice.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                Dim PriceEUR As Double = Math.Round(row(0)("PriceEUR") / row(0)("UnitPrice"), 6)
                CurrentPrice.Text = PriceEUR
            Else
                CurrentPrice.Text = "0,0"
            End If
        End If



    End Sub
    Private Sub load_ComboBoxes()
        'cbIdQtyChangesType.Items.Clear()


        Dim dtResultados As New DataTable
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT IdPriceChangesType, Type " _
                                                        & " FROM PriceChangesType ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        cbIdPriceChangesType.DataSource = dtResultados
        cbIdPriceChangesType.DisplayMember = "Type" ' Columna a mostrar
        cbIdPriceChangesType.ValueMember = "IdPriceChangesType"     ' Columna con el valor real
        'For Each row In dtResultados.Rows
        ' cbIdQtyChangesType.Items.Add(row("ProductSegment"))
        'Next
    End Sub

    Private Sub bttSave_Click(sender As Object, e As EventArgs) Handles bttSave.Click
        Dim dtResultados As New DataTable
        Dim FromDate As Date
        Dim ToDate As Date

        If (IsDate(txtFromDate.Text)) Then
            FromDate = CDate(txtFromDate.Text)
        Else
            FromDate = Today()
        End If
        If (IsDate(txtToDate.Text)) Then
            ToDate = CDate(txtToDate.Text)
        Else
            ToDate = Today().AddDays(1825)
        End If
        Me.Cursor = Cursors.WaitCursor
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM DeftaParts " _
                                                & " WHERE CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple _
                                                & " AND CustomerPlantCode = " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple _
                                                & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple _
                                                & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            If (dtResultados.Rows.Count > 0) Then ' Solo se creara modificacion si existe la pieza
                Dim IdDeftaParts As String = dtResultados(0)("IdDeftaParts").ToString
                Using con As New MySqlConnection(conString)
                    Using cmd As New MySqlCommand("SELECT * " _ ' falta agregar el fromDate y toDate para el filtering.
                                                & " FROM BudgetPriceChanges " _
                                                & " WHERE IdDeftaParts = " & ComillaSimple & IdDeftaParts & ComillaSimple _
                                                & " AND IdPriceChangesType = " & ComillaSimple & cbIdPriceChangesType.SelectedValue & ComillaSimple _
                                                & " AND IdBudget = " & ComillaSimple & IdBudget & ComillaSimple _
                                                & "", con)


                        cmd.CommandType = CommandType.Text
                        Using sda As New MySqlDataAdapter(cmd)
                            dtResultados.Clear()
                            sda.Fill(dtResultados)
                        End Using
                    End Using
                End Using
                If (dtResultados.Rows.Count = 0) Then
                    Dim Amount As Double = CDbl(txtAmount.Text)
                    Dim Percent As Double = CDbl(txtPercent.Text)
                    Dim InsertSentence = "INSERT INTO  BudgetPriceChanges " _
                                             & " (IdBudget, IdDeftaParts, IdPriceChangesType, FromDate, ToDate, Amount, Percent, Notes) " _
                                             & " VALUES ( " _
                                             & ComillaSimple & IdBudget & ComillaSimple & Coma _
                                             & ComillaSimple & IdDeftaParts & ComillaSimple & Coma _
                                             & ComillaSimple & cbIdPriceChangesType.SelectedValue & ComillaSimple & Coma _
                                             & ComillaSimple & FromDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                             & ComillaSimple & ToDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                             & ComillaSimple & Amount.ToString("G6", CultureInfo.CreateSpecificCulture("en-US")) & ComillaSimple & Coma _
                                             & ComillaSimple & Percent.ToString("G2", CultureInfo.CreateSpecificCulture("en-US")) & ComillaSimple & Coma _
                                             & ComillaSimple & txtNotes.Text & ComillaSimple _
                                             & " )" _
                                             & ""
                    Dim RecordUpdated = DataBaseUpdate(InsertSentence)
                    If (Not RecordUpdated) Then
                        MsgBox("Error insert record on Price Budget Changes.", MsgBoxStyle.Critical)
                    Else
                        ApplyPriceChangesOnBudget(IdDeftaParts, FromDate, ToDate)
                        For Each control In grpChangeInformation.Controls
                            If TypeOf control Is System.Windows.Forms.TextBox Then
                                DirectCast(control, System.Windows.Forms.TextBox).Clear()
                            ElseIf TypeOf control Is System.Windows.Forms.ComboBox Then
                                DirectCast(control, System.Windows.Forms.ComboBox).SelectedIndex = -1
                            End If
                        Next
                        MsgBox("New record insert and apply into Price Budget Changes.", MsgBoxStyle.Information)
                    End If
                Else
                    MsgBox("This Price change settings exist for this budget. Review the data.", MsgBoxStyle.Critical)

                End If
            Else
                MsgBox("The part selected not exist on the system. Review the data.", MsgBoxStyle.Critical)
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        Me.Cursor = Cursors.Default
    End Sub


    Public Function ApplyPriceChangesOnBudget(idDeftaPart As String, FromDate As Date, ToDate As Date) As Boolean
        Dim dtResultados As New DataTable
        Dim InsertSentence As String
        Dim IdBudgetPriceChanges As Int16
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT IdBudgetPriceChanges " _
                                                & " FROM BudgetPriceChanges " _
                                                & " WHERE IdDeftaParts = " & ComillaSimple & idDeftaPart & ComillaSimple _
                                                & " AND IdPriceChangesType = " & ComillaSimple & cbIdPriceChangesType.SelectedValue & ComillaSimple _
                                                & " AND IdBudget = " & ComillaSimple & IdBudget & ComillaSimple _
                                                & "", con)

                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtResultados.Clear()
                    sda.Fill(dtResultados)
                End Using
            End Using
        End Using
        If (dtResultados.Rows.Count > 0) Then
            IdBudgetPriceChanges = dtResultados(0)("IdBudgetPriceChanges").ToString

            Dim auxDate = FromDate
            Dim HeadSentence As String = "INSERT INTO BudgetPriceChangesApp (Date, IdBudgetPriceChanges) " _
                                                & " VALUES "
            Dim BodySentence = ""
            Do While auxDate <= ToDate
                Dim Sentence = "(" _
                                  & ComillaSimple & auxDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                  & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                  & ")"



                If (BodySentence = "") Then
                    BodySentence = Sentence
                Else
                    BodySentence = BodySentence & "," & Sentence
                End If
                auxDate = auxDate.AddMonths(1)
            Loop

            Dim newBudgetPriceChangesApp As Boolean = DataBaseUpdate(HeadSentence & BodySentence)
            If (newBudgetPriceChangesApp = False) Then
                MsgBox("Error on  apply price changes to new scenario.", MsgBoxStyle.Critical)
                Return newBudgetPriceChangesApp
            End If

            ' Actualizamos los precios en todos los cambios EDI, MANUAL, AGREEMENT
            InsertSentence = "UPDATE BudgetPrice " _
                                & " INNER JOIN " _
                                        & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Amount), 6) AS Amount " _
                                        & " FROM BudgetPriceChanges  " _
                                        & " INNER JOIN BudgetPriceChangesApp " _
                                            & " ON BudgetPriceChangesApp.IdBudgetPriceChanges = BudgetPriceChanges.IdBudgetPriceChanges " _
                                        & " WHERE BudgetPriceChanges.IdBudgetPriceChanges = " & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                        & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                & " ON Changesapp.IdBudget = BudgetPrice.IdBudget " _
                                & " AND Changesapp.IdDeftaParts = BudgetPrice.IdDeftaParts " _
                                & " AND Changesapp.Date = BudgetPrice.Date " _
                         & " SET BudgetPrice.Price = BudgetPrice.Price + Changesapp.Amount " _
                         & " WHERE BudgetPrice.IdBudget = " & IdBudget _
                                 & " AND BudgetPrice.IdPriceSourceType IN ('2', '3','4') " _
                                 & " AND BudgetPrice.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                 & " AND BudgetPrice.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

            newBudgetPriceChangesApp = DataBaseUpdate(InsertSentence)
            If (newBudgetPriceChangesApp = False) Then
                MsgBox("Error on copy apply price changes to new scenario.", MsgBoxStyle.Critical)
                Return newBudgetPriceChangesApp
            End If


        End If
        Return True
    End Function

    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand(Sentence, con)
                    con.Open()
                    cmd.ExecuteNonQuery()
                    con.Close()
                End Using
            End Using
            Return True
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try


    End Function

    Private Sub bttExit_Click(sender As Object, e As EventArgs) Handles bttExit.Click
        Me.Close()
    End Sub

    Private Sub cbCustomerPlantCode_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbCustomerPlantCode.SelectedIndexChanged
        If (cbCustomerPlantCode.SelectedIndex <> -1) Then
            Dim SelectSentence As String = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple & " AND CustomerPlantCode =  " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple
            Dim Row() As DataRow = dtCurrentPrice.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (Row.Length > 0) Then
                Dim PriceEUR As Double = Math.Round(Row(0)("PriceEUR") / Row(0)("UnitPrice"), 6)
                CurrentPrice.Text = PriceEUR
            Else
                CurrentPrice.Text = "0,0"
            End If
        End If
    End Sub

    Private Sub cbProductCode_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbProductCode.SelectedIndexChanged
        If (cbProductCode.SelectedIndex <> -1) Then
            Dim SelectSentence As String = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple & " AND CustomerPlantCode =  " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple
            Dim Row() As DataRow = dtCurrentPrice.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (Row.Length > 0) Then
                Dim PriceEUR As Double = Math.Round(Row(0)("PriceEUR") / Row(0)("UnitPrice"), 6)
                CurrentPrice.Text = PriceEUR
            Else
                CurrentPrice.Text = "0,0"
            End If
        End If
    End Sub


    Public Function strToDblUS(str As String) As Double
        If (str.Replace(".", "").Trim() <> "") Then
            Return Double.Parse(str, CultureInfo.CreateSpecificCulture("en-US"))
        Else
            Return 0
        End If
    End Function



    Private Sub txtAmount_Validated(sender As Object, e As EventArgs) Handles txtAmount.Validated
        If (CDbl(txtAmount.Text) <> 0) Then
            Dim Percent As Double = Math.Round((CDbl(txtAmount.Text) / CDbl(CurrentPrice.Text)) * 100, 2)
            txtPercent.Text = Percent.ToString("F2")
        Else

        End If
    End Sub


    Private Sub txtPercent_Validated(sender As Object, e As EventArgs) Handles txtPercent.Validated
        If (CDbl(txtPercent.Text) <> 0) Then
            Dim Amount As Double = Math.Round((CDbl(CurrentPrice.Text) * CDbl(txtPercent.Text)) / 100, 6)
            txtAmount.Text = Amount.ToString("F6")
        Else

        End If
    End Sub


    Private Sub txtPercent_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtPercent.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." OrElse e.KeyChar = "+" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtAmount_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtAmount.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." OrElse e.KeyChar = "+" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtPercent_TextChanged(sender As Object, e As EventArgs) Handles txtPercent.TextChanged

    End Sub

    Private Sub txtAmount_Validating(sender As Object, e As CancelEventArgs) Handles txtAmount.Validating
        Try
            Dim Amount As Double = CDbl(txtAmount.Text).ToString("G6")
        Catch ex As Exception
            e.Cancel = True
            MsgBox("Review the data, contains errors.", MsgBoxStyle.Critical)
        End Try
    End Sub

    Private Sub txtPercent_Validating(sender As Object, e As CancelEventArgs) Handles txtPercent.Validating
        Try
            Dim Percent As Double = CDbl(txtPercent.Text).ToString("G2")
        Catch ex As Exception
            e.Cancel = True
            MsgBox("Review the data, contains errors.", MsgBoxStyle.Critical)

        End Try
    End Sub

    Private Sub CurrentPrice_KeyPress(sender As Object, e As KeyPressEventArgs) Handles CurrentPrice.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub CurrentPrice_Validating(sender As Object, e As CancelEventArgs) Handles CurrentPrice.Validating
        Try
            Dim Price As Double = CDbl(CurrentPrice.Text).ToString("G6")
        Catch ex As Exception
            e.Cancel = True
            MsgBox("Review the data, contains errors.", MsgBoxStyle.Critical)
        End Try
    End Sub
End Class