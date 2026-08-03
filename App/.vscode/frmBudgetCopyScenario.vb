Imports System.ComponentModel
Imports System.Globalization
Imports System.Net.Mail
Imports System.Runtime.Remoting.Proxies
Imports Google.Protobuf.WellKnownTypes
Imports MySql.Data.MySqlClient
Imports Mysqlx
Imports Mysqlx.Resultset
Imports Mysqlx.XDevAPI.Relational
Imports Org.BouncyCastle.Utilities
Imports ZstdSharp.Unsafe

Public Class FrmBudgetCopyScenario
    Dim FromDateReal As Date
    Dim FromDateEDI As Date
    Dim FromDateBudget As Date
    Dim FromDateOEM As Date
    Dim ToDateOEM As Date
    Dim ToDateReal As Date
    Dim ToDateEDI As Date
    Dim ToDateBudget As Date
    Dim ScenarioDate As Date
    Const Coma As String = ","
    Const ComillaSimple As String = "'"
    Const conString As String = ""
    Private Sub txtToDateBudget_Validating(sender As Object, e As CancelEventArgs) Handles txtToDateBudget.Validating
        Try
            Dim ToDate = CDate(txtToDateBudget.Text).ToString("dd/MM/yyyy")
            ToDate = DateSerial(Year(ToDate), Month(ToDate) + 1, 0)
            txtToDateBudget.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtToDateBudget, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtToDateBudget, "Wrong data format")
        End Try
    End Sub

    Private Sub txtToDateEDI_Validating(sender As Object, e As CancelEventArgs) Handles txtToDateEDI.Validating
        Try
            Dim ToDate = CDate(txtToDateEDI.Text).ToString("dd/MM/yyyy")
            ToDate = DateSerial(Year(ToDate), Month(ToDate) + 1, 0)
            txtToDateEDI.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtToDateEDI, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtToDateEDI, "Wrong data format")
        End Try
    End Sub

    Private Sub txtToDateReal_Validating(sender As Object, e As CancelEventArgs) Handles txtToDateReal.Validating
        Try
            Dim ToDate = CDate(txtToDateReal.Text).ToString("dd/MM/yyyy")
            ToDate = DateSerial(Year(ToDate), Month(ToDate) + 1, 0)
            txtToDateReal.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtToDateReal, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtToDateReal, "Wrong data format")
        End Try
    End Sub

    Private Sub txtToDateReal_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtToDateReal.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtToDateEDI_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtToDateEDI.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtToDateBudget_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtToDateBudget.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtFromDateBudget_Validating(sender As Object, e As CancelEventArgs) Handles txtFromDateBudget.Validating
        Try
            Dim FromDate = CDate(txtFromDateBudget.Text).ToString("01/MM/yyyy")
            txtFromDateBudget.Text = FormatDateTime(Convert.ToDateTime(FromDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtFromDateBudget, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtFromDateBudget, "Wrong data format")
        End Try
    End Sub

    Private Sub txtFromDateEDI_Validating(sender As Object, e As CancelEventArgs) Handles txtFromDateEDI.Validating
        Try
            Dim FromDate = CDate(txtFromDateEDI.Text).ToString("01/MM/yyyy")
            txtFromDateEDI.Text = FormatDateTime(Convert.ToDateTime(FromDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtFromDateEDI, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtFromDateEDI, "Wrong data format")
        End Try
    End Sub

    Private Sub txtFromDateReal_Validating(sender As Object, e As CancelEventArgs) Handles txtFromDateReal.Validating
        Try
            Dim FromDate = CDate(txtFromDateReal.Text).ToString("01/MM/yyyy")
            txtFromDateReal.Text = FormatDateTime(Convert.ToDateTime(FromDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtFromDateReal, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtFromDateReal, "Wrong data format")
        End Try
    End Sub

    Private Sub txtFromDateBudget_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtFromDateBudget.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtFromDateEDI_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtFromDateEDI.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtFromDateReal_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtFromDateReal.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub btnAdd_Click(sender As Object, e As EventArgs) Handles btnAdd.Click
        Dim returnOK As Boolean = True
        For Each ctrl As Control In Me.Controls
            If TypeOf ctrl Is GroupBox Then
                For Each ctrl1 As Control In ctrl.Controls
                    If ErrorProvider1.GetError(ctrl1) <> "" Then
                        returnOK = False
                    End If
                Next
            End If
        Next

        If (returnOK) Then
            If Not checkDateRanges() Or
                    Not ((chkEDI.Checked And cbEDIDate.SelectedIndex <> -1) Or chkEDI.Checked = False) Or
                    Not ((chkOEM.Checked And cbOEMDate.SelectedIndex <> -1 And cbOEMPriorities.SelectedIndex <> -1) Or chkOEM.Checked = False) Then
                MsgBox("Review the input data, contains errors.", MsgBoxStyle.Critical)
            Else
                Me.Cursor = Cursors.WaitCursor
                If CreateNewBudgetScenario() Then
                    Me.Cursor = Cursors.Default
                    Me.Close()
                End If
                Me.Cursor = Cursors.Default
            End If
        Else
            MsgBox("Review the date ranges, contains errors.", MsgBoxStyle.Critical)
        End If
    End Sub
    Private Function checkDateRanges() As Boolean
        If (chkEDI.Checked) Then
            If (txtFromDateEDI.Text <> String.Empty And txtFromDateEDI.Text <> String.Empty) Then
                If (CDate(txtFromDateEDI.Text) > CDate(txtToDateEDI.Text)) Then
                    Return False
                Else
                    FromDateEDI = CDate(txtFromDateEDI.Text)
                    ToDateEDI = CDate(txtToDateEDI.Text)
                End If
            Else
                FromDateEDI = New Date(1900, 1, 1)
                ToDateEDI = New Date(1900, 1, 1)
            End If
        Else
            FromDateEDI = New Date(1900, 1, 1)
            ToDateEDI = New Date(1900, 1, 1)
        End If
        If (chkReal.Checked) Then
            If (txtFromDateReal.Text <> String.Empty And txtToDateReal.Text <> String.Empty) Then
                If (CDate(txtFromDateReal.Text) > CDate(txtToDateReal.Text)) Then
                    Return False
                Else
                    FromDateReal = CDate(txtFromDateReal.Text)
                    ToDateReal = CDate(txtToDateReal.Text)
                End If
            Else
                FromDateReal = New Date(1900, 1, 1)
                ToDateReal = New Date(1900, 1, 1)
            End If

        Else
            FromDateReal = New Date(1900, 1, 1)
            ToDateReal = New Date(1900, 1, 1)
        End If
        If (txtFromDateBudget.Text <> String.Empty And txtToDateBudget.Text <> String.Empty) Then
            If (CDate(txtFromDateBudget.Text) > CDate(txtToDateBudget.Text)) Then
                Return False
            Else
                FromDateBudget = CDate(txtFromDateBudget.Text)
                ToDateBudget = CDate(txtToDateBudget.Text)
            End If
        Else
            FromDateBudget = New Date(1900, 1, 1)
            ToDateBudget = New Date(1900, 1, 1)
        End If
        If (txtFromDateOEM.Text <> String.Empty And txtToDateOEM.Text <> String.Empty) Then
            If (CDate(txtFromDateOEM.Text) > CDate(txtToDateOEM.Text)) Then
                Return False
            Else
                FromDateOEM = CDate(txtFromDateOEM.Text)
                ToDateOEM = CDate(txtToDateOEM.Text)
            End If
        Else
            FromDateOEM = New Date(1900, 1, 1)
            ToDateOEM = New Date(1900, 1, 1)
        End If
        Return True

    End Function

    Private Sub chkReal_CheckedChanged(sender As Object, e As EventArgs) Handles chkReal.CheckedChanged
        grpRealDates.Enabled = chkReal.Checked
        If (chkReal.Checked = False) Then
            ErrorProvider1.SetError(txtFromDateReal, String.Empty)
            ErrorProvider1.SetError(txtToDateReal, String.Empty)
            txtFromDateReal.Text = String.Empty
            txtToDateReal.Text = String.Empty
        End If
    End Sub

    Private Sub chkEDI_CheckedChanged(sender As Object, e As EventArgs) Handles chkEDI.CheckedChanged
        GrpEDIDates.Enabled = chkEDI.Checked
        If (chkEDI.Checked = False) Then
            ErrorProvider1.SetError(txtFromDateEDI, String.Empty)
            ErrorProvider1.SetError(txtToDateEDI, String.Empty)
            txtFromDateEDI.Text = String.Empty
            txtToDateEDI.Text = String.Empty
            cbEDIDate.Items.Clear()
        End If
    End Sub
    Private Function CreateNewBudgetScenario() As Boolean
        Dim resultcheck = CheckNewParts()
        'addnewBudgetQtyScenario2027(32)
        'addnewBudgetPriceScenario2027(32)
        If (resultcheck) Then
            addnewBudget()
        Else
            MsgBox("Errors checking and adding new references on Defta Parts data master. Process STOPED.", MsgBoxStyle.Critical)
            Return False
        End If
        Return True
    End Function
    Private Function addnewBudget() As Boolean
        ' Insertamos el nuevo scenario
        Dim IdNewBudget = addnewBudgetScenarios()
        If (IdNewBudget > 0) Then
            Dim IdNewBudgetQty = addnewBudgetQtyScenario(IdNewBudget)
            If (IdNewBudgetQty) Then
                Dim IdNewBudgetPrice = addnewBudgetPriceScenario(IdNewBudget)
            Else
                Return False
            End If
        Else
            Return False
        End If
        Return True
    End Function
    Private Function InsertBudgetPriceAndApplyPriceChanges(IdNewBudget As Integer,
                                                           dtActualSalesPrice As DataTable,
                                                           dtBudgetPriceChanges As DataTable,
                                                           FromDate As Date,
                                                           ToDate As Date,
                                                           Type As Integer) As Boolean

        ' Insertamos precios y cambios de precios a a aplicar para las cantidades grabadas EDI , IHS, RSA, STELLANTIS en el periodo dado
        Dim SelectQtySourceType As String = ""
        If (Type = 3) Then
            SelectQtySourceType = " IN (3,4,5,6) "
        Else
            SelectQtySourceType = " IN (6) "
        End If
        Dim dtResultados As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT BudgetQty.IdBudget, BudgetQty.IdDeftaParts, BudgetQty.Date, DeftaParts.CompanyCode, DeftaParts.CustomerPlantCode, DeftaParts.ProductCode " _
                                            & " FROM BudgetQty " _
                                            & " INNER JOIN DeftaParts " _
                                                & " ON DeftaParts.IdDeftaParts = BudgetQty.IdDeftaParts " _
                                            & " WHERE  BudgetQty.IdBudget = " & IdNewBudget _
                                            & " AND BudgetQty.IdQtySourceType " & SelectQtySourceType _
                                            & " AND BudgetQty.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                            & " AND BudgetQty.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                            & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try

        Dim HeadSentenceBudgetPriceChangesApp As String = "REPLACE INTO BudgetPriceChangesApp (IdBudgetPriceChanges, Date) " _
                                                            & " VALUES  "
        Dim BodyBudgetPriceChangesApp As String = ""

        Dim HeadSentenceBudgetPrice As String = "REPLACE INTO BudgetPrice (IdBudget, IdDeftaParts, Date, Price, IdPriceSourceType) " _
                                                            & " VALUES  "
        Dim BodyBudgetPrice As String = ""
        Dim recordsBudgetPrice As Int16 = 0
        Dim recordsPriceChangesApp As Int16 = 0
        Dim Sentence As String = ""

        'Recorremos todas los periodos con cantidad del nuevo budget
        For Each row In dtResultados.Rows
            ' Localizamos el precio actual
            Dim SelectSentence = "CompanyCode = " & ComillaSimple & row("CompanyCode") & ComillaSimple _
                                & " And CustomerPlantCode = " & ComillaSimple & row("CustomerPlantCode") & ComillaSimple _
                                & " And ProductCode = " & ComillaSimple & row("ProductCode") & ComillaSimple
            Dim OrderSentence = "FromDate DESC"
            Dim rowActualSalesPrice() As DataRow
            rowActualSalesPrice = dtActualSalesPrice.Select(SelectSentence, OrderSentence)
            If rowActualSalesPrice.Length > 0 Then
                recordsBudgetPrice += 1
                If row("ProductCode") = "83653705" And row("CustomerPlantCode") = "16906" Then
                    recordsBudgetPrice = recordsBudgetPrice
                End If
                Dim PriceEUR As Double = Math.Round(rowActualSalesPrice(0)("PriceEUR") / rowActualSalesPrice(0)("UnitPrice"), 6)

                'OJO ESTO CAMBIA, LOS PRECIOS LOS ACTUALICAMOS SIEMPRE PORQUE SYLVIE MANTIENE ACTUALIZADAS LAS HYPOTESIS

                'Localizamos cambios de precio
                SelectSentence = "IdDeftaParts = " & ComillaSimple & row("IdDeftaParts") & ComillaSimple
                OrderSentence = "FromDate DESC"
                Dim rowBudgetPriceChanges() As DataRow
                rowBudgetPriceChanges = dtBudgetPriceChanges.Select(SelectSentence, OrderSentence)
                For i = 0 To rowBudgetPriceChanges.Length - 1
                    'Recorremos todos los cambios de precios existentes
                    If (CDate(row("Date")) >= CDate(rowBudgetPriceChanges(i)("FromDate")) AndAlso CDate(row("Date")) <= CDate(rowBudgetPriceChanges(i)("ToDate"))) Then

                        'Amplicamos cambio OJO HABRA QUE CAMBIARLO CUANDO HAYA PROCENTAJE
                        PriceEUR = Math.Round(PriceEUR + rowBudgetPriceChanges(i)("Amount"), 6)
                        'Si estamos en un año posterior al del presupuesto NO INDICAMOS QUE SE HA CAMBIADO EL PRECIO SI ALTERAREMOS EL PRECIO CALCULADO
                        If (Year(CDate(row("Date"))) <= Year(FromDate)) Then
                            recordsPriceChangesApp += 1
                            Sentence = "(" _
                                       & ComillaSimple & rowBudgetPriceChanges(i)("IdBudgetPriceChanges") & ComillaSimple & Coma _
                                       & ComillaSimple & CDate(row("Date")).ToString("yyyy/MM/dd") & ComillaSimple _
                                       & ")"

                            If (BodyBudgetPriceChangesApp = "") Then
                                BodyBudgetPriceChangesApp = Sentence
                            Else
                                BodyBudgetPriceChangesApp = BodyBudgetPriceChangesApp & "," & Sentence
                            End If
                        End If
                        If (recordsPriceChangesApp = 10000) Then
                            BodyBudgetPriceChangesApp = BodyBudgetPriceChangesApp & ";"
                            Dim InsertError As Boolean = DataBaseUpdate(HeadSentenceBudgetPriceChangesApp & BodyBudgetPriceChangesApp)
                            If (InsertError = False) Then
                                Return False
                            End If
                            BodyBudgetPriceChangesApp = ""
                            recordsPriceChangesApp = 0
                        End If
                    End If
                Next


                'GRABAMOS PRECIO BudgetPrice que ya  tendra la acumulacion total
                Sentence = "(" _
                                   & ComillaSimple & IdNewBudget & ComillaSimple & Coma _
                                   & ComillaSimple & row("IdDeftaParts") & ComillaSimple & Coma _
                                   & ComillaSimple & CDate(row("Date")).ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                   & ComillaSimple & PriceEUR.ToString("G", CultureInfo.CreateSpecificCulture("en-US")) & ComillaSimple & Coma _
                                   & ComillaSimple & "3" & ComillaSimple _
                                   & ")"

                If (BodyBudgetPrice = "") Then
                    BodyBudgetPrice = Sentence
                Else
                    BodyBudgetPrice = BodyBudgetPrice & "," & Sentence
                End If

                If (recordsBudgetPrice = 10000) Then
                    BodyBudgetPrice = BodyBudgetPrice & ";"
                    Dim InsertError As Boolean = DataBaseUpdate(HeadSentenceBudgetPrice & BodyBudgetPrice)
                    If (InsertError = False) Then
                        Return False
                    End If
                    BodyBudgetPrice = ""
                    recordsBudgetPrice = 0
                End If
            End If
        Next
        If (recordsBudgetPrice > 0) Then
            Dim InsertError As Boolean = DataBaseUpdate(HeadSentenceBudgetPrice & BodyBudgetPrice)
            If (InsertError = False) Then
                Return False
            End If
        End If
        If (recordsPriceChangesApp > 0) Then
            Dim InsertError As Boolean = DataBaseUpdate(HeadSentenceBudgetPriceChangesApp & BodyBudgetPriceChangesApp)
            If (InsertError = False) Then
                Return False
            End If
        End If
        Return True
    End Function
    Private Function addnewBudgetPriceScenario(IdNewBudget As Integer) As Boolean
        Dim posInicio As Integer = txtOriginalScenario.Text.IndexOf("[") ' Encuentra la posición de '['
        Dim posFin As Integer = txtOriginalScenario.Text.IndexOf("]", posInicio) ' Busca ']' desde la posición de '['
        Dim IdOriginalBudget As String = txtOriginalScenario.Text.Substring(posInicio + 1, posFin - posInicio - 1)

        ' Insertamos Real Price 
        Dim InsertSentence = "INSERT INTO BudgetPrice (IdBudget, IdDeftaParts, Date, Price, IdPriceSourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " DeftaParts.IdDeftaParts " & Coma _
                                    & " date_add(date_add(LAST_DAY(InvoiceDate),interval 1 DAY),interval -1 MONTH) AS Date " & Coma _
                                    & " CASE " _
                                        & " WHEN Currency = 'EUR' THEN  ROUND(SUM(AmountEUR) / SUM(Qty),6) " _
                                        & " ELSE  ROUND(SUM(AmountEUR) / SUM(Qty),6) " _
                                    & " END AS Price " & Coma _
                                    & " 1 As IdPriceSourceType " _
                            & " FROM CustomerInvoices " _
                            & " INNER JOIN DeftaParts " _
                                    & " ON DeftaParts.CompanyCode = CustomerInvoices.CompanyCode AND DeftaParts.CustomerPlantCode = CustomerInvoices.CustomerPlantCode " _
                                    & " AND DeftaParts.ProductCode = CustomerInvoices.ProductCode " _
                            & " WHERE InvoiceDate >=  " & ComillaSimple & FromDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND InvoiceDate <=  " & ComillaSimple & ToDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " GROUP BY DeftaParts.IdDeftaParts, Date "

        Dim newBudgetPriceScenario As Boolean = DataBaseUpdate(InsertSentence)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on copy EDI Price to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        ' Insertamos Budget Price
        InsertSentence = "INSERT INTO BudgetPrice (IdBudget, IdDeftaParts, Date, Price, IdPriceSourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " IdDeftaParts " & Coma _
                                    & " Date " & Coma _
                                    & " Price " & Coma _
                                    & " IdPriceSourceType " _
                            & " FROM BudgetPrice " _
                            & " WHERE  IdBudget = " & IdOriginalBudget _
                                    & " AND Date >= " & ComillaSimple & FromDateBudget.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND Date <=  " & ComillaSimple & ToDateBudget.ToString("yyyy-MM-dd") & ComillaSimple


        newBudgetPriceScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on copy Budget Price to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        ' Budget Cambios precios a aplicar
        InsertSentence = "INSERT INTO BudgetPriceChanges (IdBudget, IdDeftaParts, IdPriceChangesType, FromDate, ToDate, Amount, Percent, Notes) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " IdDeftaParts " & Coma _
                                    & " IdPriceChangesType " & Coma _
                                    & " FromDate " & Coma _
                                    & " ToDate " & Coma _
                                    & " Amount " & Coma _
                                    & " Percent " & Coma _
                                    & " Notes " _
                            & " FROM BudgetPriceChanges " _
                            & " WHERE  IdBudget = " & IdOriginalBudget _
                                    & " AND IdDeftaParts IN " _
                                            & " (SELECT IdDeftaParts " _
                                                & " FROM BudgetQty " _
                                                & " WHERE IdBudget = " & IdNewBudget _
                                                & " )"


        newBudgetPriceScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on copy Budget Price Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        ' Cargamos los precios actuales
        Dim dtActualSalesPrice As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * From ActualSalesPrice", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtActualSalesPrice.Clear()
                        sda.Fill(dtActualSalesPrice)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try

        ' Cargamos los cambios a aplicar
        Dim dtBudgetPriceChanges As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * From BudgetPriceChanges " _
                                            & " WHERE  BudgetPriceChanges.IdBudget = " & IdNewBudget _
                                            & "", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtBudgetPriceChanges.Clear()
                        sda.Fill(dtBudgetPriceChanges)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try

        ' Insertamos precios y cambios de precios a a aplicar para las cantidades grabadas EDI 
        newBudgetPriceScenario = InsertBudgetPriceAndApplyPriceChanges(IdNewBudget, dtActualSalesPrice, dtBudgetPriceChanges, FromDateEDI, ToDateEDI, 6)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on insert/apply Budget Price Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        ' Insertamos precios y cambios de precios a a aplicar para las cantidades grabadas, IHS, RSA, STELLANTIS
        newBudgetPriceScenario = InsertBudgetPriceAndApplyPriceChanges(IdNewBudget, dtActualSalesPrice, dtBudgetPriceChanges, FromDateOEM, ToDateOEM, 3)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on insert/apply Budget Price Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If



        ' Budget Cambios aplicados
        InsertSentence = "INSERT INTO BudgetPriceChangesApp (Date, IdBudgetPriceChanges) " _
                            & " SELECT " _
                                    & " BudgetPrice.Date AS Date " & Coma _
                                    & " BudgetPriceChanges.IdBudgetPriceChanges AS IdBudgetPriceChanges " _
                            & " FROM BudgetPrice " _
                            & " INNER JOIN BudgetPriceChanges " _
                                & " ON BudgetPriceChanges.IdBudget = BudgetPrice.IdBudget " _
                                & " AND BudgetPriceChanges.IdDeftaParts = BudgetPrice.IdDeftaParts " _
                            & " WHERE  BudgetPrice.IdBudget = " & IdNewBudget _
                                & " AND BudgetPrice.Date >= " & ComillaSimple & FromDateBudget.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetPrice.Date <= " & ComillaSimple & ToDateBudget.ToString("yyyy-MM-dd") & ComillaSimple


        newBudgetPriceScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on copy apply prices changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        Return True
    End Function

    Private Function addnewBudgetQtyScenario(IdNewBudget As Integer) As Boolean
        ' Insertamos Real

        Dim InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " DeftaParts.IdDeftaParts " & Coma _
                                    & " date_add(date_add(LAST_DAY(InvoiceDate),interval 1 DAY),interval -1 MONTH) AS Date " & Coma _
                                    & " SUM(Qty) as Qty " & Coma _
                                    & " 1 AS IdQtySourceType " _
                            & " FROM CustomerInvoices " _
                            & " INNER JOIN DeftaParts " _
                                    & " ON DeftaParts.CompanyCode = CustomerInvoices.CompanyCode AND DeftaParts.CustomerPlantCode = CustomerInvoices.CustomerPlantCode " _
                                    & " AND DeftaParts.ProductCode = CustomerInvoices.ProductCode " _
                            & " WHERE InvoiceDate >=  " & ComillaSimple & FromDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND InvoiceDate <=  " & ComillaSimple & ToDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " GROUP BY DeftaParts.IdDeftaParts, Date "

        Dim newBudgetQtyScenario As Boolean = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Customer Invoices Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' Insertamos EDI
        Dim EDIDate As Date = CDate(cbEDIDate.SelectedItem)
        InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " DeftaParts.IdDeftaParts " & Coma _
                                    & " date_add(date_add(LAST_DAY(DeliveryDate),interval 1 DAY),interval -1 MONTH) AS Date " & Coma _
                                    & " SUM(Qty) as Qty " & Coma _
                                    & " 6 AS IdQtySourceType " _
                            & " FROM EDI " _
                            & " INNER JOIN DeftaParts " _
                                    & " ON DeftaParts.CompanyCode = EDI.CompanyCode AND DeftaParts.CustomerPlantCode = EDI.CustomerPlantCode " _
                                    & " AND DeftaParts.ProductCode = EDI.ProductCode " _
                            & " WHERE DateAnalysis = " & ComillaSimple & EDIDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate >=  " & ComillaSimple & FromDateEDI.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate <=  " & ComillaSimple & ToDateEDI.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " GROUP BY DeftaParts.IdDeftaParts, Date "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy EDI Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If
        Dim posInicio As Integer = txtOriginalScenario.Text.IndexOf("[") ' Encuentra la posición de '['
        Dim posFin As Integer = txtOriginalScenario.Text.IndexOf("]", posInicio) ' Busca ']' desde la posición de '['
        Dim IdOriginalBudget As String = txtOriginalScenario.Text.Substring(posInicio + 1, posFin - posInicio - 1)


        ' Insertamos Budget
        InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " IdDeftaParts " & Coma _
                                    & " Date " & Coma _
                                    & " Qty " & Coma _
                                    & " IdQtySourceType " _
                            & " FROM BudgetQty " _
                            & " WHERE  IdBudget = " & IdOriginalBudget _
                                    & " AND Date >= " & ComillaSimple & FromDateBudget.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND Date <=  " & ComillaSimple & ToDateBudget.ToString("yyyy-MM-dd") & ComillaSimple


        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Budget Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        'No modificamos cantidades porque es una copia de buget y ya estan aplicados

        Dim OEMDate As Date = CDate(cbOEMDate.SelectedItem)

        'Grabamos Volumenes utilizados
        If cbOEMPriorities.SelectedItem = "IHS" Then
            InsertSentence = "INSERT INTO BudgetVolumes (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " '3' " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " ON DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND Source = 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested "
        Else
            InsertSentence = "INSERT INTO BudgetVolumes (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " CASE " _
                                        & " WHEN Source = 'RSA' THEN '4' " _
                                        & " WHEN Source = 'STELLANTIS' THEN '5' " _
                                  & " END AS IdQtySourceType " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " On DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " And Source <> 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested, IdQtySourceType "
        End If

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Volumes Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        'Insertamos OEM en las cantidades budget. Si no hay informacion de OEM o la planta es interna el sistema debe de coger EDI

        InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " DeftaParts.IdDeftaParts " & Coma _
                                    & " date_add(date_add(LAST_DAY(DeliveryDate),interval 1 DAY),interval -1 MONTH) AS Date " & Coma _
                                    & " SUM(Qty) as Qty " & Coma _
                                    & " 6 AS IdQtySourceType " _
                            & " FROM EDI " _
                            & " INNER JOIN DeftaParts " _
                                    & " ON DeftaParts.CompanyCode = EDI.CompanyCode AND DeftaParts.CustomerPlantCode = EDI.CustomerPlantCode " _
                                    & " AND DeftaParts.ProductCode = EDI.ProductCode " _
                            & " WHERE DateAnalysis = " & ComillaSimple & EDIDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate >=  " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " GROUP BY DeftaParts.IdDeftaParts, Date "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy EDI Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If


        If cbOEMPriorities.SelectedItem = "IHS" Then
            InsertSentence = "REPLACE INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " '3' " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " ON DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                                 & " AND DeftaPartsLinkVehicle.VehicleId  > 500 " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND Source = 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested "
        Else
            InsertSentence = "REPLACE INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " CASE " _
                                        & " WHEN Source = 'RSA' THEN '4' " _
                                        & " WHEN Source = 'STELLANTIS' THEN '5' " _
                                  & " END AS IdQtySourceType " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " On DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                                  & " AND DeftaPartsLinkVehicle.VehicleId  > 500 " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " And Source <> 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested, IdQtySourceType "
        End If
        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy OEM Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' Una vez insertadas las cantidades por todos los motivos, introduccimos los cambios aplicados

        ' Budget Cambios a aplicar
        InsertSentence = "INSERT INTO BudgetQtyChanges (IdBudget, IdDeftaParts, IdQtyChangesType, FromDate, ToDate, Value, Notes) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " IdDeftaParts " & Coma _
                                    & " IdQtyChangesType " & Coma _
                                    & " FromDate " & Coma _
                                    & " ToDate " & Coma _
                                    & " Value " & Coma _
                                    & " Notes " _
                            & " FROM BudgetQtyChanges " _
                            & " WHERE  IdBudget = " & IdOriginalBudget _
                                    & " AND IdDeftaParts IN " _
                                            & " (SELECT IdDeftaParts " _
                                                & " FROM BudgetQty " _
                                                & " WHERE IdBudget = " & IdNewBudget _
                                                & " )"


        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Budget Qty Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' Budget Cambios aplicados
        InsertSentence = "INSERT INTO BudgetQtyChangesApp (Date, IdBudgetQtyChanges) " _
                            & " SELECT " _
                                    & " BudgetQty.Date AS Date " & Coma _
                                    & " BudgetQtyChanges.IdBudgetQtyChanges AS IdBudgetQtyChanges " _
                            & " FROM BudgetQty " _
                            & " INNER JOIN BudgetQtyChanges " _
                                & " ON BudgetQtyChanges.IdBudget = BudgetQty.IdBudget " _
                                & " AND BudgetQtyChanges.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " WHERE  BudgetQty.IdBudget = " & IdNewBudget _
                                & " AND BudgetQty.Date >= " & ComillaSimple & FromDateBudget.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetQty.Date <= " & ComillaSimple & ToDateBudget.ToString("yyyy-MM-dd") & ComillaSimple


        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Budget Qty Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' OEM Cambios aplicados solo se lo aplicamos si las cantidades han venido de OEM
        InsertSentence = "INSERT INTO BudgetQtyChangesApp (Date, IdBudgetQtyChanges) " _
                            & " SELECT " _
                                    & " BudgetQty.Date AS Date " & Coma _
                                    & " BudgetQtyChanges.IdBudgetQtyChanges AS IdBudgetQtyChanges " _
                            & " FROM BudgetQty " _
                            & " INNER JOIN BudgetQtyChanges " _
                                & " ON BudgetQtyChanges.IdBudget = BudgetQty.IdBudget " _
                                & " AND BudgetQtyChanges.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " WHERE  BudgetQty.IdBudget = " & IdNewBudget _
                                & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' OEM Actualizamos las cantidades aplicamos los cambios unitariamente
        InsertSentence = "UPDATE BudgetQty " _
                            & " INNER JOIN " _
                                    & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                    & " FROM BudgetQtyChanges  " _
                                    & " INNER JOIN BudgetQtyChangesApp " _
                                        & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                    & " WHERE BudgetQtyChanges.IdQtyChangesType = 2 " _ 'APLICAMOS PONDERACION
                                    & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                            & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                            & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " AND Changesapp.Date = BudgetQty.Date " _
                     & " SET BudgetQty.Qty = BudgetQty.Qty * Changesapp.Value " _
                     & " WHERE BudgetQty.IdBudget = " & IdNewBudget _
                            & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        InsertSentence = "UPDATE BudgetQty " _
                            & " INNER JOIN " _
                                    & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                    & " FROM BudgetQtyChanges  " _
                                    & " INNER JOIN BudgetQtyChangesApp " _
                                        & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                        & " WHERE BudgetQtyChanges.IdQtyChangesType = 1 " _ 'APLICAMOS COEFICIENTE
                                    & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                            & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                            & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " AND Changesapp.Date = BudgetQty.Date " _
                     & " SET BudgetQty.Qty = BudgetQty.Qty * Changesapp.Value " _
                     & " WHERE BudgetQty.IdBudget = " & IdNewBudget _
                            & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        Return True
    End Function
    Private Function addnewBudgetScenarios() As Int16
        Dim IdNewBudget As Integer = -1
        Dim OEMDate As Date = CDate(cbOEMDate.SelectedItem)
        Dim EDIDate As Date = CDate(cbEDIDate.SelectedItem)

        Dim InsertSentence = "INSERT INTO BudgetScenarios (CreationDate, Name, FromDate, IdStatusType, VolumesVersion, VolumesSource, EDIVersion " _
                                                 & " ) VALUES (" _
                                                 & ComillaSimple & Today().ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                                 & ComillaSimple & txtBudgetName.Text & ComillaSimple & Coma _
                                                 & ComillaSimple & ScenarioDate.ToString("yyyy-MM-dd") & ComillaSimple & Coma _
                                                 & "1" & Coma _
                                                 & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple & Coma _
                                                 & ComillaSimple & cbOEMPriorities.SelectedItem & ComillaSimple & Coma _
                                                 & ComillaSimple & EDIDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                                 & ")"
        Dim InsertOK As Boolean = DataBaseUpdate(InsertSentence)
        If (InsertOK) Then
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT IdBudget FROM BudgetScenarios " _
                                                & " WHERE Name = " & ComillaSimple & txtBudgetName.Text & ComillaSimple _
                                                & " ORDER BY IdBudget DESC LIMIT 1", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        Using dt As New DataTable
                            sda.Fill(dt)
                            If (dt.Rows.Count > 0) Then
                                IdNewBudget = dt.Rows(dt.Rows.Count - 1)("IdBudget")
                            Else
                                IdNewBudget = -1
                            End If
                        End Using
                    End Using
                End Using
            End Using
        Else
            IdNewBudget = -1
        End If
        Return IdNewBudget
    End Function


    Private Function CheckNewParts() As Boolean
        Dim newrecords As Integer
        Dim EDIDate As Date = CDate(cbEDIDate.SelectedItem)
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT DISTINCT EDI.CompanyCode, EDI.CustomerPlantCode, EDI.CustomerPlantName, EDI.ProductCode, EDI.ProductName, " _
                                            & "EDI.CustomerProductCode, EDI.CustomerGroupName FROM `EDI` LEFT JOIN DeftaParts " _
                                            & "ON DeftaParts.CompanyCode = EDI.CompanyCode AND DeftaParts.CustomerPlantCode = EDI.CustomerPlantCode " _
                                            & "AND DeftaParts.ProductCode = EDI.ProductCode " _
                                            & "WHERE DeftaParts.CompanyCode IS NULL AND DeftaParts.CustomerPlantCode IS NULL " _
                                            & "AND DeftaParts.ProductCode IS NULL " _
                                            & "AND EDI.DeliveryDate >= " & ComillaSimple & FromDateEDI.ToString("yyyy-MM-dd") & ComillaSimple _
                                            & "AND EDI.DeliveryDate <= " & ComillaSimple & ToDateEDI.ToString("yyyy-MM-dd") & ComillaSimple _
                                            & "AND EDI.DateAnalysis = " & ComillaSimple & EDIDate.ToString("yyyy-MM-dd") & ComillaSimple, con)

                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    Using dt As New DataTable
                        sda.Fill(dt)
                        For i = 0 To dt.Rows.Count - 1
                            Dim row As DataRow = dt.Rows(i)
                            Dim InsertSentence = "INSERT INTO DeftaParts (CompanyCode, CustomerPlantCode, ProductCode, CustomerPlantName, ProductName, CustomerProductCode, MGFGroup, CreatedDate " _
                                                  & " ) VALUES (" _
                                                  & ComillaSimple & row("CompanyCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("CustomerPlantCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("ProductCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("CustomerPlantName") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("ProductName") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("CustomerProductCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("CustomerGroupName") & ComillaSimple & Coma _
                                                  & ComillaSimple & Today().ToString("yyyy/MM/dd") & ComillaSimple _
                                                  & ")"
                            Dim InsertOK As Boolean = DataBaseUpdate(InsertSentence)
                            If (InsertOK = False) Then
                                Return False
                            End If
                            newrecords += 1
                        Next
                    End Using
                End Using
            End Using
        End Using
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT DISTINCT CustomerInvoices.CompanyCode, CustomerInvoices.CustomerPlantCode, CustomerInvoices.ProductCode " _
                                            & " FROM CustomerInvoices  " _
                                            & " LEFT JOIN DeftaParts " _
                                                & " ON DeftaParts.CompanyCode = CustomerInvoices.CompanyCode " _
                                                & " AND DeftaParts.CustomerPlantCode = CustomerInvoices.CustomerPlantCode " _
                                                & " AND DeftaParts.ProductCode = CustomerInvoices.ProductCode " _
                                            & " WHERE DeftaParts.CompanyCode IS NULL " _
                                                & " AND DeftaParts.CustomerPlantCode IS NULL AND DeftaParts.ProductCode IS NULL  " _
                                                & "AND CustomerInvoices.InvoiceDate >= " & ComillaSimple & FromDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                                                & "AND CustomerInvoices.InvoiceDate <= " & ComillaSimple & ToDateReal.ToString("yyyy-MM-dd") & ComillaSimple _
                                            & "", con)

                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    Using dt As New DataTable
                        sda.Fill(dt)
                        For i = 0 To dt.Rows.Count - 1
                            Dim row As DataRow = dt.Rows(i)
                            Dim InsertSentence = "INSERT INTO DeftaParts (CompanyCode, CustomerPlantCode, ProductCode, CreatedDate " _
                                                  & " ) VALUES (" _
                                                  & ComillaSimple & row("CompanyCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("CustomerPlantCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & row("ProductCode") & ComillaSimple & Coma _
                                                  & ComillaSimple & Today().ToString("yyyy/MM/dd") & ComillaSimple _
                                                  & ")"
                            Dim InsertOK As Boolean = DataBaseUpdate(InsertSentence)
                            If (InsertOK = False) Then
                                Return False
                            End If
                            newrecords += 1
                        Next
                    End Using
                End Using
            End Using
        End Using
        If (newrecords > 0) Then
            MsgBox(newrecords & " new references added to Defta Parts master data", MsgBoxStyle.Information)
        End If
        Return True
    End Function
    Private Sub LoadEDIDates()

        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT DISTINCT DateAnalysis FROM EDI", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    Using dt As New DataTable
                        sda.Fill(dt)
                        cbEDIDate.Items.Clear()
                        For i = 0 To dt.Rows.Count - 1
                            Dim row As DataRow = dt.Rows(i)
                            cbEDIDate.Items.Add(row("DateAnalysis"))
                        Next
                    End Using
                End Using
            End Using
        End Using
    End Sub
    Private Sub LoadOEMDates()

        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT DISTINCT DateImported FROM VolumesSource", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    Using dt As New DataTable
                        sda.Fill(dt)
                        cbOEMDate.Items.Clear()
                        For i = 0 To dt.Rows.Count - 1
                            Dim row As DataRow = dt.Rows(i)
                            cbOEMDate.Items.Add(row("DateImported"))
                        Next
                    End Using
                End Using
            End Using
        End Using
    End Sub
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

    Private Sub FrmBudgetCopyScenario_Load(sender As Object, e As EventArgs) Handles Me.Load
        LoadEDIDates()
        LoadOEMDates()
    End Sub

    Private Sub txtBudgetName_Validating(sender As Object, e As CancelEventArgs) Handles txtBudgetName.Validating
        If (txtBudgetName.Text <> String.Empty) Then
            ErrorProvider1.SetError(txtBudgetName, String.Empty)
        Else
            ErrorProvider1.SetError(txtBudgetName, "Budget name is requied")
        End If
    End Sub

    Private Sub txtScenarioDate_Validating(sender As Object, e As CancelEventArgs) Handles txtScenarioDate.Validating
        Try
            Dim ToDate = CDate(txtScenarioDate.Text).ToString("dd/MM/yyyy")
            txtScenarioDate.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtScenarioDate, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtScenarioDate, "Wrong data format")
        End Try

    End Sub

    Private Sub txtScenarioDate_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtScenarioDate.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub chkOEM_CheckedChanged(sender As Object, e As EventArgs) Handles chkOEM.CheckedChanged
        grpOEM.Enabled = chkOEM.Checked
        If (chkOEM.Checked = False) Then
            ErrorProvider1.SetError(txtFromDateOEM, String.Empty)
            ErrorProvider1.SetError(txtToDateOEM, String.Empty)
            txtFromDateOEM.Text = String.Empty
            txtToDateOEM.Text = String.Empty
            cbOEMDate.Items.Clear()
        End If
    End Sub

    Private Sub txtFromDateOEM_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtFromDateOEM.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtToDateOEM_KeyPress(sender As Object, e As KeyPressEventArgs) Handles txtToDateOEM.KeyPress
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub

    Private Sub txtFromDateOEM_Validating(sender As Object, e As CancelEventArgs) Handles txtFromDateOEM.Validating
        Try
            Dim FromDate = CDate(txtFromDateOEM.Text).ToString("01/MM/yyyy")
            txtFromDateOEM.Text = FormatDateTime(Convert.ToDateTime(FromDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtFromDateOEM, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtFromDateOEM, "Wrong data format")
        End Try
    End Sub

    Private Sub txtToDateOEM_Validating(sender As Object, e As CancelEventArgs) Handles txtToDateOEM.Validating
        Try
            Dim ToDate = CDate(txtToDateOEM.Text).ToString("dd/MM/yyyy")
            ToDate = DateSerial(Year(ToDate), Month(ToDate) + 1, 0)
            txtToDateOEM.Text = FormatDateTime(Convert.ToDateTime(ToDate), DateFormat.ShortDate)
            ErrorProvider1.SetError(txtToDateOEM, String.Empty)
        Catch ex As Exception
            ErrorProvider1.SetError(txtToDateOEM, "Wrong data format")
        End Try
    End Sub
    Private Function addnewBudgetQtyScenario2027(IdNewBudget As Integer) As Boolean
        ' Insertamos Real


        Dim posInicio As Integer = txtOriginalScenario.Text.IndexOf("[") ' Encuentra la posición de '['
        Dim posFin As Integer = txtOriginalScenario.Text.IndexOf("]", posInicio) ' Busca ']' desde la posición de '['
        Dim IdOriginalBudget As String = txtOriginalScenario.Text.Substring(posInicio + 1, posFin - posInicio - 1)




        'No modificamos cantidades porque es una copia de buget y ya estan aplicados
        Dim InsertSentence As String
        Dim OEMDate As Date = CDate(cbOEMDate.SelectedItem)

        'Grabamos Volumenes utilizados
        If cbOEMPriorities.SelectedItem = "IHS" Then
            InsertSentence = "INSERT INTO BudgetVolumes (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " '3' " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " ON DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND Source = 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested "
        Else
            InsertSentence = "INSERT INTO BudgetVolumes (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " CASE " _
                                        & " WHEN Source = 'RSA' THEN '4' " _
                                        & " WHEN Source = 'STELLANTIS' THEN '5' " _
                                  & " END AS IdQtySourceType " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " On DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " And Source <> 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested, IdQtySourceType "
        End If
        Dim newBudgetQtyScenario As Boolean = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy Volumes Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        'Insertamos OEM en las cantidades budget. Si no hay informacion de OEM o la planta es interna el sistema debe de coger EDI

        Dim EDIDate As Date = CDate(cbEDIDate.SelectedItem)
        InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                            & " SELECT " _
                                    & IdNewBudget & Coma _
                                    & " DeftaParts.IdDeftaParts " & Coma _
                                    & " date_add(date_add(LAST_DAY(DeliveryDate),interval 1 DAY),interval -1 MONTH) AS Date " & Coma _
                                    & " SUM(Qty) as Qty " & Coma _
                                    & " 6 AS IdQtySourceType " _
                            & " FROM EDI " _
                            & " INNER JOIN DeftaParts " _
                                    & " ON DeftaParts.CompanyCode = EDI.CompanyCode AND DeftaParts.CustomerPlantCode = EDI.CustomerPlantCode " _
                                    & " AND DeftaParts.ProductCode = EDI.ProductCode " _
                            & " WHERE DateAnalysis = " & ComillaSimple & EDIDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate >=  " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                    & " AND DeliveryDate <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " GROUP BY DeftaParts.IdDeftaParts, Date "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy EDI Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If


        If cbOEMPriorities.SelectedItem = "IHS" Then
            InsertSentence = "REPLACE INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " '3' " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " ON DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                                 & " AND DeftaPartsLinkVehicle.VehicleId  > 500 " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND Source = 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested "
        Else
            InsertSentence = "REPLACE INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) " _
                          & " SELECT " _
                                  & IdNewBudget & Coma _
                                  & " IdDeftaParts " & Coma _
                                  & " DateRequested As Date " & Coma _
                                  & " SUM(QtyRequested) As Qty " & Coma _
                                  & " CASE " _
                                        & " WHEN Source = 'RSA' THEN '4' " _
                                        & " WHEN Source = 'STELLANTIS' THEN '5' " _
                                  & " END AS IdQtySourceType " _
                          & " FROM VolumesSource " _
                          & " INNER JOIN DeftaPartsLinkVehicle " _
                                 & " On DeftaPartsLinkVehicle.VehicleId = VolumesSource.VehicleId " _
                                  & " AND DeftaPartsLinkVehicle.VehicleId  > 500 " _
                          & " WHERE  DateImported = " & ComillaSimple & OEMDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " And Source <> 'IHS' " _
                                  & " AND DateRequested >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DateRequested <=  " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                  & " AND DeftaPartsLinkVehicle.IdDeftaParts <> 0 " _
                          & "GROUP BY IdDeftaParts, DateRequested, IdQtySourceType "
        End If
        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy OEM Qty to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' Una vez insertadas las cantidades por todos los motivos, introduccimos los cambios aplicados




        ' OEM Cambios aplicados solo se lo aplicamos si las cantidades han venido de OEM
        InsertSentence = "INSERT INTO BudgetQtyChangesApp (Date, IdBudgetQtyChanges) " _
                            & " SELECT " _
                                    & " BudgetQty.Date AS Date " & Coma _
                                    & " BudgetQtyChanges.IdBudgetQtyChanges AS IdBudgetQtyChanges " _
                            & " FROM BudgetQty " _
                            & " INNER JOIN BudgetQtyChanges " _
                                & " ON BudgetQtyChanges.IdBudget = BudgetQty.IdBudget " _
                                & " AND BudgetQtyChanges.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " WHERE  BudgetQty.IdBudget = " & IdNewBudget _
                                & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        ' OEM Actualizamos las cantidades aplicamos los cambios unitariamente
        InsertSentence = "UPDATE BudgetQty " _
                            & " INNER JOIN " _
                                    & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                    & " FROM BudgetQtyChanges  " _
                                    & " INNER JOIN BudgetQtyChangesApp " _
                                        & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                    & " WHERE BudgetQtyChanges.IdQtyChangesType = 2 " _ 'APLICAMOS PONDERACION
                                    & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                            & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                            & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " AND Changesapp.Date = BudgetQty.Date " _
                     & " SET BudgetQty.Qty = BudgetQty.Qty * Changesapp.Value " _
                     & " WHERE BudgetQty.IdBudget = " & IdNewBudget _
                            & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        InsertSentence = "UPDATE BudgetQty " _
                            & " INNER JOIN " _
                                    & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                    & " FROM BudgetQtyChanges  " _
                                    & " INNER JOIN BudgetQtyChangesApp " _
                                        & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                        & " WHERE BudgetQtyChanges.IdQtyChangesType = 1 " _ 'APLICAMOS COEFICIENTE
                                    & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                            & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                            & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                            & " AND Changesapp.Date = BudgetQty.Date " _
                     & " SET BudgetQty.Qty = BudgetQty.Qty * Changesapp.Value " _
                     & " WHERE BudgetQty.IdBudget = " & IdNewBudget _
                            & " AND BudgetQty.Date >= " & ComillaSimple & FromDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.Date <= " & ComillaSimple & ToDateOEM.ToString("yyyy-MM-dd") & ComillaSimple _
                            & " AND BudgetQty.IdQtySourceType IN ('3','4','5') "

        newBudgetQtyScenario = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyScenario = False) Then
            MsgBox("Error on copy apply quantities changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetQtyScenario
        End If

        Return True
    End Function
    Private Function addnewBudgetPriceScenario2027(IdNewBudget As Integer) As Boolean
        Dim posInicio As Integer = txtOriginalScenario.Text.IndexOf("[") ' Encuentra la posición de '['
        Dim posFin As Integer = txtOriginalScenario.Text.IndexOf("]", posInicio) ' Busca ']' desde la posición de '['
        Dim IdOriginalBudget As String = txtOriginalScenario.Text.Substring(posInicio + 1, posFin - posInicio - 1)




        ' Cargamos los precios actuales
        Dim dtActualSalesPrice As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * From ActualSalesPrice", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtActualSalesPrice.Clear()
                        sda.Fill(dtActualSalesPrice)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try

        ' Cargamos los cambios a aplicar
        Dim dtBudgetPriceChanges As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * From BudgetPriceChanges " _
                                            & " WHERE  BudgetPriceChanges.IdBudget = " & IdNewBudget _
                                            & "", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtBudgetPriceChanges.Clear()
                        sda.Fill(dtBudgetPriceChanges)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try



        ' Insertamos precios y cambios de precios a a aplicar para las cantidades grabadas, IHS, RSA, STELLANTIS
        Dim newBudgetPriceScenario As Boolean = InsertBudgetPriceAndApplyPriceChanges(IdNewBudget, dtActualSalesPrice, dtBudgetPriceChanges, FromDateOEM, ToDateOEM, 3)
        If (newBudgetPriceScenario = False) Then
            MsgBox("Error on insert/apply Budget Price Changes to new scenario.", MsgBoxStyle.Critical)
            Return newBudgetPriceScenario
        End If

        Return True
    End Function
End Class